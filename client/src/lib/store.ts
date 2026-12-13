import { io, type Socket } from 'socket.io-client';
import type {
  Ack,
  CaughtPayload,
  ClientToServerEvents,
  GameStartPayload,
  Phase,
  PlayerPublic,
  RoomState,
  Role,
  RoundOverPayload,
  ServerToClientEvents,
  WorldSnapshot,
} from '@sat/shared';
import { PLAYER_COLORS } from '@sat/shared';

export type SatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const TOKEN_KEY = 'sat.token';
const SESSION_KEY = 'sat.session';
const NAME_KEY = 'sat.name';

export interface StoredSession {
  code: string;
  token: string;
  name: string;
  playerId: string;
}

export const readToken = (): string => {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
};

export const loadSession = (): StoredSession | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.code || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
};

const saveSession = (s: StoredSession) => localStorage.setItem(SESSION_KEY, JSON.stringify(s));
const clearStoredSession = () => localStorage.removeItem(SESSION_KEY);

export const readName = (): string => localStorage.getItem(NAME_KEY) ?? '';

/**
 * Mutable game state read every frame by Phaser. Kept outside React so the
 * renderer is never tied to the UI render cycle.
 */
export const gameView = {
  localId: null as string | null,
  phase: 'lobby' as Phase,
  endsAt: null as number | null,
  serverOffset: 0,
  roles: {} as Record<string, Role>,
  catcherId: null as string | null,
  spawns: {} as Record<string, { x: number; y: number }>,
  positions: {} as Record<string, { x: number; y: number }>,
  round: 0,
  players: [] as PlayerPublic[],
  world: null as WorldSnapshot | null,
  correction: null as { x: number; y: number } | null,
  catchFx: [] as Array<{ x: number; y: number }>,
  local: null as { x: number; y: number; hidden: boolean; moving: boolean; dir: number } | null,
};

export const colorIndex = (color: string): number => {
  const i = PLAYER_COLORS.indexOf(color);
  return i >= 0 ? i : 0;
};

export const serverNow = (): number => Date.now() + gameView.serverOffset;

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'success';
}

export interface AppState {
  connected: boolean;
  room: RoomState | null;
  myId: string | null;
  playerCount: number;
  results: RoundOverPayload | null;
  lastCaught: CaughtPayload | null;
  toast: Toast | null;
  error: string | null;
  busy: boolean;
  round: number;
}

let state: AppState = {
  connected: false,
  room: null,
  myId: null,
  playerCount: 0,
  results: null,
  lastCaught: null,
  toast: null,
  error: null,
  busy: false,
  round: 0,
};

const listeners = new Set<() => void>();

const set = (patch: Partial<AppState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getState = (): AppState => state;

let toastId = 0;
export const showToast = (text: string, tone: Toast['tone'] = 'info') => {
  set({ toast: { id: ++toastId, text, tone } });
};
export const clearToast = () => set({ toast: null });
export const clearError = () => set({ error: null });

let socket: SatSocket | null = null;

const applyRoom = (room: RoomState) => {
  gameView.localId = state.myId;
  gameView.serverOffset = room.serverTime - Date.now();
  gameView.phase = room.phase;
  gameView.endsAt = room.endsAt;
  gameView.catcherId = room.catcherId;
  gameView.players = room.players;
  gameView.round = room.round;
  set({ room, playerCount: room.players.length, round: room.round });
  if (room.phase === 'lobby') {
    set({ results: null });
    gameView.roles = {};
    gameView.spawns = {};
    gameView.positions = {};
    gameView.world = null;
  }
};

const setMyId = (myId: string | null) => {
  // The Phaser scene reads the local player id from gameView, so keep it in sync.
  gameView.localId = myId;
  set({ myId });
};

const applyStart = (payload: GameStartPayload) => {
  gameView.localId = state.myId;  gameView.roles = payload.roles;
  gameView.spawns = payload.spawns;
  gameView.positions = payload.positions ?? payload.spawns;
  gameView.catcherId = payload.catcherId;
  gameView.phase = payload.phase;
  gameView.endsAt = payload.endsAt;
  gameView.round = payload.round;
  gameView.serverOffset = payload.serverTime - Date.now();
  gameView.world = null;
  gameView.catchFx = [];
  gameView.correction = null;
  gameView.local = null;
  set({ results: null, error: null, round: payload.round });
  showToast(payload.phase === 'hiding' ? 'Hide now — 20 seconds!' : 'The seek has begun', 'info');
};

export function getSocket(): SatSocket {
  if (socket) return socket;
  socket = io({
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 4000,
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    set({ connected: true });
    const saved = loadSession();
    if (saved && !state.room) {
      socket!.emit('room:resume', { code: saved.code, token: saved.token }, (res: Ack) => {
        if (res.ok && res.playerId) {
          setMyId(res.playerId);
          saveSession({ ...saved, playerId: res.playerId });
        } else {
          clearStoredSession();
        }
      });
    }
  });

  socket.on('disconnect', () => set({ connected: false }));

  socket.on('room:state', (room) => applyRoom(room));
  socket.on('game:start', (payload) => applyStart(payload));
  socket.on('game:phase', (payload) => {
    gameView.phase = payload.phase;
    gameView.endsAt = payload.endsAt;
    gameView.serverOffset = payload.serverTime - Date.now();
    if (payload.phase === 'seeking') showToast('The Catcher is coming. Run!', 'warn');
    if (payload.phase === 'lobby') set({ results: null });
  });
  socket.on('world', (snapshot) => {
    gameView.world = snapshot;
  });
  socket.on('game:caught', (payload) => {
    gameView.catchFx.push({ x: payload.x, y: payload.y });
    if (gameView.catchFx.length > 6) gameView.catchFx.shift();
    set({ lastCaught: payload });
  });
  socket.on('game:over', (payload) => {
    gameView.phase = 'ended';
    set({ results: payload });
  });
  socket.on('game:miss', () => showToast('Nothing but empty air', 'warn'));
  socket.on('pos:correct', (payload) => {
    gameView.correction = { x: payload.x, y: payload.y };
  });
  socket.on('error:msg', (payload) => set({ error: payload.message, busy: false }));
  socket.on('room:closed', (payload) => {
    clearStoredSession();
    gameView.phase = 'lobby';
    gameView.roles = {};
    gameView.spawns = {};
    gameView.world = null;
    setMyId(null);
    set({ room: null, results: null, error: payload.reason });
  });

  return socket;
}

const handleAck = (res: Ack, name: string) => {
  set({ busy: false });
  if (!res.ok || !res.code || !res.playerId) {
    set({ error: res.error ?? 'Something went wrong' });
    return;
  }
  const stored: StoredSession = {
    code: res.code,
    token: readToken(),
    name,
    playerId: res.playerId,
  };
  saveSession(stored);
  setMyId(res.playerId);
  set({ error: null, results: null });
};

export function createRoom(name: string): void {
  const clean = name.trim().slice(0, 14) || 'Player';
  localStorage.setItem(NAME_KEY, clean);
  set({ busy: true, error: null });
  getSocket().emit('room:create', { name: clean, token: readToken() }, (res) => handleAck(res, clean));
}

export function joinRoom(code: string, name: string): void {
  const clean = name.trim().slice(0, 14) || 'Player';
  localStorage.setItem(NAME_KEY, clean);
  set({ busy: true, error: null });
  getSocket().emit(
    'room:join',
    { code: code.trim().toUpperCase(), name: clean, token: readToken() },
    (res) => handleAck(res, clean),
  );
}

export function setReady(ready: boolean): void {
  getSocket().emit('player:ready', { ready });
}

export function startGame(): void {
  getSocket().emit('game:start');
}

export function rematch(): void {
  getSocket().emit('game:rematch');
}

export function leaveRoom(): void {
  getSocket().emit('room:leave');
  clearStoredSession();
  gameView.roles = {};
  gameView.spawns = {};
  gameView.world = null;
  gameView.phase = 'lobby';
  gameView.local = null;
  setMyId(null);
  set({ room: null, results: null, lastCaught: null });
}

export function requestCatch(targetId?: string): void {
  getSocket().emit('player:catch', targetId ? { targetId } : {});
}
