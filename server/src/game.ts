import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  BUSH_HIDE_PADDING,
  CATCH_COOLDOWN_MS,
  CATCH_RADIUS,
  HIDING_MS,
  MAP,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  PLAYER_SPEED,
  RECONNECT_GRACE_MS,
  REVEAL_RADIUS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SEEKING_MS,
  SPAWNS,
  hideZoneAt,
  toWorld,
  type Ack,
  type ClientToServerEvents,
  type GameStartPayload,
  type InterServerEvents,
  type PlayerPublic,
  type Role,
  type RoomState,
  type ServerToClientEvents,
  type SocketData,
  type WorldPlayer,
} from '@sat/shared';

type SatServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type SatSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

interface Member {
  id: string;
  token: string;
  name: string;
  color: string;
  ready: boolean;
  role: Role;
  alive: boolean;
  caught: boolean;
  connected: boolean;
  host: boolean;
  socketId: string | null;
  joinedAt: number;
  disconnectedAt: number | null;
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  hidden: boolean;
  lastPosAt: number;
  lastCatchAt: number;
}

type Phase = 'lobby' | 'hiding' | 'seeking' | 'ended';

interface Room {
  code: string;
  members: Map<string, Member>;
  phase: Phase;
  endsAt: number | null;
  startedAt: number | null;
  round: number;
  catcherId: string | null;
  createdAt: number;
}

export interface SatGameOptions {
  hidingMs?: number;
  seekingMs?: number;
  netTickMs?: number;
  tickMs?: number;
  graceMs?: number;
  catchCooldownMs?: number;
  random?: () => number;
  now?: () => number;
}

const NAME_MAX = 14;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export class SatGame {
  private rooms = new Map<string, Room>();
  private bySocket = new Map<string, { roomCode: string; memberId: string }>();
  private timers: NodeJS.Timeout[] = [];
  private opts: Required<Omit<SatGameOptions, 'random' | 'now'>> & Pick<SatGameOptions, 'random' | 'now'>;

  constructor(
    private io: SatServer,
    options: SatGameOptions = {},
  ) {
    this.opts = {
      hidingMs: options.hidingMs ?? HIDING_MS,
      seekingMs: options.seekingMs ?? SEEKING_MS,
      netTickMs: options.netTickMs ?? 100,
      tickMs: options.tickMs ?? 250,
      graceMs: options.graceMs ?? RECONNECT_GRACE_MS,
      catchCooldownMs: options.catchCooldownMs ?? CATCH_COOLDOWN_MS,
      random: options.random,
      now: options.now,
    };
    this.timers.push(setInterval(() => this.tick(), this.opts.tickMs));
    this.timers.push(setInterval(() => this.pumpWorld(), this.opts.netTickMs));
  }

  dispose(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
  }

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private rand(): number {
    return this.opts.random ? this.opts.random() : Math.random();
  }

  register(socket: SatSocket): void {
    socket.on('room:create', (payload, ack) => this.createRoom(socket, payload, ack));
    socket.on('room:join', (payload, ack) => this.joinRoom(socket, payload, ack));
    socket.on('room:resume', (payload, ack) => this.resumeRoom(socket, payload, ack));
    socket.on('room:leave', () => this.leave(socket));
    socket.on('player:ready', (payload) => this.setReady(socket, Boolean(payload?.ready)));
    socket.on('game:start', () => this.startGame(socket));
    socket.on('game:rematch', () => this.rematch(socket));
    socket.on('player:pos', (payload) => this.position(socket, payload));
    socket.on('player:catch', (payload) => this.catch(socket, payload?.targetId));
    socket.on('player:name', (payload) => this.rename(socket, payload?.name));
    socket.on('disconnect', () => this.disconnect(socket));
  }

  // ---------------------------------------------------------------- rooms

  private randomCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Unable to allocate a free room code');
  }

  private cleanName(name: unknown): string {
    const raw = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() : '';
    return (raw || 'Player').slice(0, NAME_MAX);
  }

  private validToken(token: unknown): token is string {
    return typeof token === 'string' && token.length >= 8 && token.length <= 80;
  }

  private nextColor(room: Room): string {
    const used = new Set([...room.members.values()].map((m) => m.color));
    return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[room.members.size % PLAYER_COLORS.length];
  }

  private newMember(room: Room, socket: SatSocket, name: string, token: string): Member {
    const spawn = SPAWNS.hiders[room.members.size % SPAWNS.hiders.length];
    const member: Member = {
      id: randomUUID().slice(0, 8),
      token,
      name,
      color: this.nextColor(room),
      ready: false,
      role: 'hider',
      alive: false,
      caught: false,
      connected: true,
      host: room.members.size === 0,
      socketId: socket.id,
      joinedAt: this.now(),
      disconnectedAt: null,
      x: spawn.x,
      y: spawn.y,
      dir: 0,
      moving: false,
      hidden: false,
      lastPosAt: this.now(),
      lastCatchAt: 0,
    };
    room.members.set(member.id, member);
    this.bySocket.set(socket.id, { roomCode: room.code, memberId: member.id });
    if (room.members.size === 1) room.code = room.code;
    return member;
  }

  private detachTokenFromOtherRooms(token: string, socketId: string): void {
    for (const room of this.rooms.values()) {
      for (const m of room.members.values()) {
        if (m.token === token && m.socketId !== socketId) {
          this.removeMember(room, m.id, true);
        }
      }
    }
  }

  createRoom(socket: SatSocket, payload: { name?: string; token?: string }, ack?: (res: Ack) => void): void {
    const token = payload?.token;
    if (!this.validToken(token)) {
      ack?.({ ok: false, error: 'Missing session token' });
      return;
    }
    this.detachTokenFromOtherRooms(token, socket.id);
    const room: Room = {
      code: this.randomCode(),
      members: new Map(),
      phase: 'lobby',
      endsAt: null,
      startedAt: null,
      round: 0,
      catcherId: null,
      createdAt: this.now(),
    };
    this.rooms.set(room.code, room);
    const member = this.newMember(room, socket, this.cleanName(payload.name), token);
    ack?.({ ok: true, code: room.code, playerId: member.id, token });
    this.broadcastRoom(room);
  }

  joinRoom(socket: SatSocket, payload: { code?: string; name?: string; token?: string }, ack?: (res: Ack) => void): void {
    const token = payload?.token;
    if (!this.validToken(token)) {
      ack?.({ ok: false, error: 'Missing session token' });
      return;
    }
    const code = String(payload?.code ?? '').toUpperCase().trim();
    const room = this.rooms.get(code);
    if (!room) {
      ack?.({ ok: false, error: 'Room not found. Check the code.' });
      return;
    }

    const existing = [...room.members.values()].find((m) => m.token === token);
    if (existing) {
      ack?.({ ok: true, code: room.code, playerId: existing.id, token });
      this.resumeMember(socket, room, existing);
      return;
    }

    if (room.members.size >= MAX_PLAYERS) {
      ack?.({ ok: false, error: 'This room is full (8 players).' });
      return;
    }
    if (room.phase !== 'lobby') {
      ack?.({ ok: false, error: 'That round is already in progress.' });
      return;
    }
    this.detachTokenFromOtherRooms(token, socket.id);
    const member = this.newMember(room, socket, this.cleanName(payload.name), token);
    ack?.({ ok: true, code: room.code, playerId: member.id, token });
    this.broadcastRoom(room);
  }

  resumeRoom(socket: SatSocket, payload: { code?: string; token?: string }, ack?: (res: Ack) => void): void {
    const token = payload?.token;
    if (!this.validToken(token)) {
      ack?.({ ok: false, error: 'Missing session token' });
      return;
    }
    const room = this.rooms.get(String(payload?.code ?? '').toUpperCase());
    if (!room) {
      ack?.({ ok: false, error: 'Room closed' });
      return;
    }
    const member = [...room.members.values()].find((m) => m.token === token);
    if (!member) {
      ack?.({ ok: false, error: 'You are no longer in this room' });
      return;
    }
    ack?.({ ok: true, code: room.code, playerId: member.id, token });
    this.resumeMember(socket, room, member);
  }

  private resumeMember(socket: SatSocket, room: Room, member: Member): void {
    if (member.socketId && member.socketId !== socket.id) {
      this.bySocket.delete(member.socketId);
      this.io.to(member.socketId).emit('room:closed', { reason: 'This player reconnected in another tab.' });
      this.io.sockets.sockets.get(member.socketId)?.disconnect(true);
    }
    member.socketId = socket.id;
    member.connected = true;
    member.disconnectedAt = null;
    this.bySocket.set(socket.id, { roomCode: room.code, memberId: member.id });
    this.broadcastRoom(room);
    if (room.phase !== 'lobby') {
      this.io.to(socket.id).emit('game:start', this.startPayload(room, room.phase === 'hiding' ? 'hiding' : 'seeking'));
      if (room.phase === 'ended') {
        this.io.to(socket.id).emit('game:over', this.resultsPayload(room, 'time-up', [...room.members.values()].filter((m) => m.caught).map((m) => m.id), [...room.members.values()].filter((m) => m.role === 'hider' && m.alive).map((m) => m.id)));
      }
    }
  }

  private leave(socket: SatSocket): void {
    const ref = this.bySocket.get(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    this.bySocket.delete(socket.id);
    if (!room) return;
    this.removeMember(room, ref.memberId, false);
    this.broadcastRoom(room);
  }

  private activeRoomFor(socket: SatSocket): { room: Room; member: Member } | null {
    const ref = this.bySocket.get(socket.id);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomCode);
    if (!room) return null;
    const member = room.members.get(ref.memberId);
    if (!member) return null;
    return { room, member };
  }

  private setReady(socket: SatSocket, ready: boolean): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx || ctx.room.phase !== 'lobby') return;
    ctx.member.ready = ready;
    this.broadcastRoom(ctx.room);
  }

  private rename(socket: SatSocket, name: unknown): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx) return;
    ctx.member.name = this.cleanName(name);
    this.broadcastRoom(ctx.room);
  }

  // ---------------------------------------------------------------- game flow

  private startGame(socket: SatSocket): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx) return;
    const { room, member } = ctx;
    if (!member.host) {
      socket.emit('error:msg', { code: 'not-host', message: 'Only the host can start the round.' });
      return;
    }
    if (room.phase !== 'lobby') return;
    const connected = [...room.members.values()].filter((m) => m.connected);
    if (connected.length < MIN_PLAYERS) {
      socket.emit('error:msg', { code: 'too-few', message: 'At least 2 players are needed.' });
      return;
    }
    const notReady = connected.filter((m) => !m.host && !m.ready);
    if (notReady.length > 0) {
      socket.emit('error:msg', {
        code: 'not-ready',
        message: `Waiting for ${notReady.map((m) => m.name).join(', ')} to get ready.`,
      });
      return;
    }
    this.startRound(room);
  }

  private rematch(socket: SatSocket): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx) return;
    if (!ctx.member.host) return;
    if (ctx.room.phase !== 'ended') return;
    this.startRound(ctx.room);
  }

  private startRound(room: Room): void {
    room.round += 1;
    room.phase = 'hiding';
    room.startedAt = this.now();
    room.endsAt = this.now() + this.opts.hidingMs;

    const connected = [...room.members.values()].filter((m) => m.connected);
    for (const m of room.members.values()) {
      m.role = 'spectator';
      m.alive = false;
      m.caught = false;
      m.hidden = false;
      m.moving = false;
      m.ready = false;
      m.lastCatchAt = 0;
    }

    const catcher = connected[Math.floor(this.rand() * connected.length)];
    room.catcherId = catcher?.id ?? null;
    if (catcher) {
      catcher.role = 'catcher';
      catcher.alive = true;
      catcher.x = SPAWNS.catcher.x;
      catcher.y = SPAWNS.catcher.y;
    }

    const spawnOrder = [...SPAWNS.hiders];
    for (let i = spawnOrder.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [spawnOrder[i], spawnOrder[j]] = [spawnOrder[j], spawnOrder[i]];
    }

    let spawnIndex = 0;
    for (const m of connected) {
      if (m.id === catcher?.id) continue;
      m.role = 'hider';
      m.alive = true;
      const spawn = spawnOrder[spawnIndex++ % spawnOrder.length];
      m.x = spawn.x;
      m.y = spawn.y;
      m.dir = 0;
      m.lastPosAt = this.now();
    }

    this.emitStart(room, 'hiding');
    this.broadcastRoom(room);
  }

  private startPayload(room: Room, phase: 'hiding' | 'seeking'): GameStartPayload {
    const roles: Record<string, Role> = {};
    const spawns: Record<string, { x: number; y: number }> = {};
    const positions: Record<string, { x: number; y: number }> = {};
    for (const m of room.members.values()) {
      roles[m.id] = m.role;
      spawns[m.id] = { x: m.x, y: m.y };
      positions[m.id] = { x: m.x, y: m.y };
    }
    return {
      phase,
      endsAt: room.endsAt ?? 0,
      serverTime: this.now(),
      catcherId: room.catcherId ?? '',
      round: room.round,
      roles,
      spawns,
      positions,
    };
  }

  private emitStart(room: Room, phase: 'hiding' | 'seeking'): void {
    for (const m of room.members.values()) {
      if (!m.socketId) continue;
      this.io.to(m.socketId).emit('game:start', this.startPayload(room, phase));
    }
  }

  private endRound(room: Room, winner: 'catcher' | 'hiders', reason: 'all-caught' | 'time-up' | 'catcher-left'): void {
    if (room.phase === 'ended') return;
    room.phase = 'ended';
    room.endsAt = null;
    const caughtIds = [...room.members.values()].filter((m) => m.caught).map((m) => m.id);
    const survivorIds = [...room.members.values()].filter((m) => m.role === 'hider' && m.alive).map((m) => m.id);
    const payload = this.resultsPayload(room, reason, caughtIds, survivorIds, winner);
    for (const m of room.members.values()) {
      if (m.socketId) this.io.to(m.socketId).emit('game:over', payload);
    }
    this.broadcastRoom(room);
  }

  private resultsPayload(
    room: Room,
    reason: 'all-caught' | 'time-up' | 'catcher-left',
    caughtIds: string[],
    survivorIds: string[],
    winner?: 'catcher' | 'hiders',
  ) {
    const inferred: 'catcher' | 'hiders' =
      winner ?? (reason === 'all-caught' ? 'catcher' : 'hiders');
    return {
      winner: inferred,
      reason,
      caughtIds,
      survivorIds,
      catcherId: room.catcherId,
    };
  }

  // ---------------------------------------------------------------- gameplay input

  private position(socket: SatSocket, payload: { x?: number; y?: number; dir?: number; moving?: boolean; hidden?: boolean }): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx) return;
    const { room, member } = ctx;
    if (room.phase !== 'hiding' && room.phase !== 'seeking') return;
    if (member.role === 'spectator') return;
    if (room.phase === 'hiding' && member.role === 'catcher') return;

    const now = this.now();
    const dt = Math.max(0, now - member.lastPosAt) / 1000;
    member.lastPosAt = now;

    const x = Number(payload?.x);
    const y = Number(payload?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    const dist = Math.hypot(x - member.x, y - member.y);
    const maxDist = PLAYER_SPEED * 1.18 * Math.min(dt, 1) + 60;
    if (dist > maxDist) {
      if (member.socketId) this.io.to(member.socketId).emit('pos:correct', { x: member.x, y: member.y });
      return;
    }

    const bx = toWorld(MAP.bounds.x);
    const by = toWorld(MAP.bounds.y);
    const bw = toWorld(MAP.bounds.w);
    const bh = toWorld(MAP.bounds.h);
    member.x = clamp(x, bx, bx + bw);
    member.y = clamp(y, by, by + bh);
    member.dir = clamp(Math.round(Number(payload?.dir) || 0), 0, 3);
    member.moving = Boolean(payload?.moving);
    member.hidden =
      member.role === 'hider' && Boolean(payload?.hidden) && hideZoneAt(member.x, member.y, BUSH_HIDE_PADDING) !== null;
  }

  private catch(socket: SatSocket, targetId?: string): void {
    const ctx = this.activeRoomFor(socket);
    if (!ctx) return;
    const { room, member } = ctx;
    if (room.phase !== 'seeking' || member.role !== 'catcher') return;

    const now = this.now();
    if (now - member.lastCatchAt < this.opts.catchCooldownMs) return;
    member.lastCatchAt = now;

    let target = targetId ? room.members.get(targetId) : undefined;
    if (target && (target.role !== 'hider' || !target.alive || !target.connected)) target = undefined;

    if (!target) {
      let bestD = Infinity;
      for (const m of room.members.values()) {
        if (m.role !== 'hider' || !m.alive || !m.connected) continue;
        const d = Math.hypot(m.x - member.x, m.y - member.y);
        if (d < bestD) {
          bestD = d;
          target = m;
        }
      }
    }

    const distance = target ? Math.hypot(target.x - member.x, target.y - member.y) : Infinity;
    if (!target || distance > CATCH_RADIUS) {
      if (member.socketId) this.io.to(member.socketId).emit('game:miss');
      return;
    }

    target.alive = false;
    target.caught = true;
    target.role = 'spectator';
    target.hidden = false;

    const survivors = [...room.members.values()].filter((m) => m.role === 'hider' && m.alive).length;
    const caughtPayload = {
      hiderId: target.id,
      catcherId: member.id,
      survivors,
      x: target.x,
      y: target.y,
    };
    for (const m of room.members.values()) {
      if (m.socketId) this.io.to(m.socketId).emit('game:caught', caughtPayload);
    }
    this.broadcastRoom(room);

    if (survivors === 0) this.endRound(room, 'catcher', 'all-caught');
  }

  // ---------------------------------------------------------------- networking

  private pumpWorld(): void {
    for (const room of this.rooms.values()) {
      if (room.phase !== 'hiding' && room.phase !== 'seeking') continue;
      const catcher = room.catcherId ? room.members.get(room.catcherId) : undefined;
      const base: WorldPlayer[] = [];
      for (const m of room.members.values()) {
        if (!m.connected && !m.alive) continue;
        base.push({ id: m.id, x: m.x, y: m.y, dir: m.dir, moving: m.moving, hidden: m.hidden, alive: m.alive });
      }

      for (const m of room.members.values()) {
        if (!m.socketId) continue;
        const isCatcher = m.id === room.catcherId;
        if (!isCatcher) {
          this.io.to(m.socketId).emit('world', { players: base, t: this.now() });
          continue;
        }
        const visible: WorldPlayer[] = [];
        const hiddenIds: string[] = [];
        for (const p of base) {
          if (p.id === m.id) {
            visible.push(p);
            continue;
          }
          const member = room.members.get(p.id);
          const isHiddenHider = !!member && member.role === 'hider' && p.hidden;
          if (isHiddenHider) {
            const d = catcher ? Math.hypot(p.x - catcher.x, p.y - catcher.y) : Infinity;
            if (d <= REVEAL_RADIUS) visible.push(p);
            else hiddenIds.push(p.id);
          } else {
            visible.push(p);
          }
        }
        this.io.to(m.socketId).emit('world', { players: visible, hiddenIds, t: this.now() });
      }
    }
  }

  private roomState(room: Room): RoomState {
    const players: PlayerPublic[] = [...room.members.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((m) => ({
        id: m.id,
        name: m.name,
        color: m.color,
        ready: m.ready || m.host,
        role: m.role,
        alive: m.alive,
        connected: m.connected,
        host: m.host,
      }));
    return {
      code: room.code,
      phase: room.phase,
      players,
      maxPlayers: MAX_PLAYERS,
      catcherId: room.catcherId,
      endsAt: room.endsAt,
      serverTime: this.now(),
      round: room.round,
    };
  }

  private broadcastRoom(room: Room): void {
    const state = this.roomState(room);
    for (const m of room.members.values()) {
      if (m.socketId) this.io.to(m.socketId).emit('room:state', state);
    }
  }

  // ---------------------------------------------------------------- lifecycle

  private disconnect(socket: SatSocket): void {
    const ref = this.bySocket.get(socket.id);
    this.bySocket.delete(socket.id);
    if (!ref) return;
    const room = this.rooms.get(ref.roomCode);
    if (!room) return;
    const member = room.members.get(ref.memberId);
    if (!member) return;
    member.connected = false;
    member.socketId = null;
    member.disconnectedAt = this.now();
    this.broadcastRoom(room);
  }

  private removeMember(room: Room, memberId: string, silent: boolean): void {
    const member = room.members.get(memberId);
    if (!member) return;
    room.members.delete(memberId);
    if (member.socketId) this.bySocket.delete(member.socketId);

    if (member.host) {
      const next = [...room.members.values()].find((m) => m.connected) ?? [...room.members.values()][0];
      if (next) next.host = true;
    }

    if (room.phase === 'hiding' || room.phase === 'seeking') {
      if (member.id === room.catcherId) {
        this.endRound(room, 'hiders', 'catcher-left');
      } else if (member.role === 'hider' && member.alive) {
        member.alive = false;
        const survivors = [...room.members.values()].filter((m) => m.role === 'hider' && m.alive).length;
        if (survivors === 0 && room.members.size > 0) this.endRound(room, 'catcher', 'all-caught');
      }
    }

    if (!silent) this.broadcastRoom(room);
    if (room.members.size === 0) this.rooms.delete(room.code);
  }

  private tick(): void {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      for (const m of [...room.members.values()]) {
        if (!m.connected && m.disconnectedAt !== null && now - m.disconnectedAt > this.opts.graceMs) {
          this.removeMember(room, m.id, false);
        }
      }
      if (room.members.size === 0) {
        this.rooms.delete(room.code);
        continue;
      }
      if (room.phase === 'hiding' && room.endsAt !== null && now >= room.endsAt) {
        room.phase = 'seeking';
        room.endsAt = now + this.opts.seekingMs;
        for (const m of room.members.values()) {
          if (m.socketId) this.io.to(m.socketId).emit('game:phase', { phase: 'seeking', endsAt: room.endsAt, serverTime: now });
        }
        this.broadcastRoom(room);
      } else if (room.phase === 'seeking' && room.endsAt !== null && now >= room.endsAt) {
        this.endRound(room, 'hiders', 'time-up');
      }
    }
  }

  /** Test/debug helper. */
  roomCount(): number {
    return this.rooms.size;
  }
}
