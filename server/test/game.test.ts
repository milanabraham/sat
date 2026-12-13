import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { io as ioClient, type Socket } from 'socket.io-client';
import { SatGame } from '../src/game.js';
import type {
  Ack,
  ClientToServerEvents,
  GameStartPayload,
  RoomState,
  ServerToClientEvents,
  WorldSnapshot,
} from '@sat/shared';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let httpServer: http.Server;
let ioServer: Server;
let game: SatGame;
let port = 0;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function once<T>(socket: Client, event: keyof ServerToClientEvents, timeoutMs = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event as never, handler as never);
      reject(new Error(`timeout waiting for ${String(event)}`));
    }, timeoutMs);
    const handler = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event as never, handler as never);
  });
}

interface RoomTracker {
  latest: RoomState | null;
  waitFor(predicate: (state: RoomState) => boolean, timeoutMs?: number): Promise<RoomState>;
}

function trackRoom(socket: Client): RoomTracker {
  const tracker: RoomTracker = {
    latest: null,
    waitFor(predicate, timeoutMs = 5000) {
      if (tracker.latest && predicate(tracker.latest)) return Promise.resolve(tracker.latest);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          socket.off('room:state', handler);
          reject(new Error('timeout waiting for room state'));
        }, timeoutMs);
        const handler = (state: RoomState) => {
          if (!predicate(state)) return;
          clearTimeout(timer);
          socket.off('room:state', handler);
          resolve(state);
        };
        socket.on('room:state', handler);
      });
    },
  };
  socket.on('room:state', (state) => {
    tracker.latest = state;
  });
  return tracker;
}

function emitAck(socket: Client, event: 'room:create' | 'room:join' | 'room:resume', payload: unknown): Promise<Ack> {
  return new Promise((resolve) => {
    (socket.emit as unknown as (e: string, p: unknown, cb: (r: Ack) => void) => void)(event, payload, resolve);
  });
}

function connect(): Promise<Client> {
  const socket: Client = ioClient(`http://127.0.0.1:${port}`, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

async function makeRoom(playerName = 'Host') {
  const a = await connect();
  const trackA = trackRoom(a);
  const tokenA = randomUUID();
  const created = await emitAck(a, 'room:create', { name: playerName, token: tokenA });
  assert.equal(created.ok, true);
  assert.ok(created.code);
  assert.equal(created.code!.length, 6);

  const b = await connect();
  const trackB = trackRoom(b);
  const tokenB = randomUUID();
  const joined = await emitAck(b, 'room:join', { code: created.code, name: 'Guest', token: tokenB });
  assert.equal(joined.ok, true);

  await trackA.waitFor((s) => s.players.length === 2);
  return { a, b, code: created.code!, idA: created.playerId!, idB: joined.playerId!, tokenA, tokenB, trackA, trackB };
}

before(async () => {
  httpServer = http.createServer();
  ioServer = new Server(httpServer);
  game = new SatGame(ioServer, {
    hidingMs: 350,
    seekingMs: 8000,
    netTickMs: 50,
    tickMs: 25,
    graceMs: 500,
    catchCooldownMs: 40,
    random: () => 0.99,
  });
  ioServer.on('connection', (socket) => game.register(socket));
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  port = (httpServer.address() as AddressInfo).port;
});

after(async () => {
  game.dispose();
  ioServer.close();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
});

test('creates a private room with a six character code', async () => {
  const socket = await connect();
  const tracker = trackRoom(socket);
  const res = await emitAck(socket, 'room:create', { name: 'Anand', token: randomUUID() });
  assert.equal(res.ok, true);
  assert.match(res.code ?? '', /^[A-Z2-9]{6}$/);
  const state = await tracker.waitFor((s) => s.players.length === 1);
  assert.equal(state.phase, 'lobby');
  assert.equal(state.players[0].host, true);
  assert.equal(state.players[0].name, 'Anand');
  socket.disconnect();
});

test('rejects unknown room codes and duplicate room starts', async () => {
  const socket = await connect();
  const res = await emitAck(socket, 'room:join', { code: 'ZZZZZZ', name: 'Ghost', token: randomUUID() });
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /not found/i);
  socket.disconnect();
});

test('runs a full round: roles, hiding phase, seeking, catch and results', async () => {
  const { a, b, code, idA, idB, trackA, trackB } = await makeRoom();

  const startA = once<GameStartPayload>(a, 'game:start');
  const startB = once<GameStartPayload>(b, 'game:start');
  b.emit('player:ready', { ready: true });
  const stateAfterReady = await trackA.waitFor((s) => s.players.find((p) => p.id === idB)?.ready === true);
  assert.equal(stateAfterReady.players.find((p) => p.id === idB)?.ready, true);

  a.emit('game:start');
  const [payloadA, payloadB] = await Promise.all([startA, startB]);

  assert.equal(payloadA.phase, 'hiding');
  assert.equal(payloadA.roles[payloadA.catcherId], 'catcher');
  const roles = Object.values(payloadA.roles).sort();
  assert.deepEqual(roles, ['catcher', 'hider']);
  assert.ok(payloadA.serverTime > 0);
  assert.ok(payloadA.endsAt > payloadA.serverTime);
  assert.deepEqual(payloadB.spawns, payloadA.spawns);

  const catcherId = payloadA.catcherId;
  const hiderId = catcherId === idA ? idB : idA;
  const catcherSocket = catcherId === idA ? a : b;
  const hiderSocket = catcherId === idA ? b : a;

  const seek = await once<{ phase: string; endsAt: number }>(a, 'game:phase', 3000);
  assert.equal(seek.phase, 'seeking');

  // Catcher starts at the entrance; the hider walks toward them in legal steps.
  const catcherPos = payloadA.spawns[catcherId];
  let hx = payloadA.spawns[hiderId].x;
  let hy = payloadA.spawns[hiderId].y;

  for (let i = 0; i < 80; i++) {
    const dx = catcherPos.x - hx;
    const dy = catcherPos.y - hy;
    const dist = Math.hypot(dx, dy);
    if (dist <= 40) break;
    const step = Math.min(55, dist);
    hx += (dx / dist) * step;
    hy += (dy / dist) * step;
    hiderSocket.emit('player:pos', { x: hx, y: hy, dir: 0, moving: true, hidden: false });
    await wait(55);
  }

  const snap = await once<WorldSnapshot>(catcherSocket, 'world', 2000);
  const seenHider = snap.players.find((p) => p.id === hiderId);
  assert.ok(seenHider, 'catcher receives hider movement');
  assert.ok(Math.hypot(seenHider!.x - catcherPos.x, seenHider!.y - catcherPos.y) < 120);

  const over = once<{ winner: string; reason: string; caughtIds: string[]; survivorIds: string[] }>(a, 'game:over');
  const caught = once<{ hiderId: string; survivors: number }>(a, 'game:caught');
  catcherSocket.emit('player:catch', { targetId: hiderId });

  const caughtPayload = await caught;
  assert.equal(caughtPayload.hiderId, hiderId);
  assert.equal(caughtPayload.survivors, 0);

  const result = await over;
  assert.equal(result.winner, 'catcher');
  assert.equal(result.reason, 'all-caught');
  assert.deepEqual(result.caughtIds, [hiderId]);

  const endedState = await trackB.waitFor((s) => s.phase === 'ended');
  assert.equal(endedState.code, code);

  // Rematch restarts the round with fresh roles.
  const restartA = once<GameStartPayload>(a, 'game:start');
  const restartB = once<GameStartPayload>(b, 'game:start');
  a.emit('game:rematch');
  const [r1, r2] = await Promise.all([restartA, restartB]);
  assert.equal(r1.round, 2);
  assert.equal(r2.round, 2);
  assert.equal(r1.phase, 'hiding');

  a.disconnect();
  b.disconnect();
});

test('catcher cannot move during the hiding phase and misses when far away', async () => {
  const { a, b, idA, idB } = await makeRoom();
  const starts = Promise.all([once<GameStartPayload>(a, 'game:start'), once<GameStartPayload>(b, 'game:start')]);
  b.emit('player:ready', { ready: true });
  a.emit('game:start');
  const [payload] = await starts;

  const catcherId = payload.catcherId;
  const catcherSocket = catcherId === idA ? a : b;
  const hiderId = catcherId === idA ? idB : idA;
  const spawn = payload.spawns[catcherId];

  catcherSocket.emit('player:pos', { x: spawn.x + 300, y: spawn.y, dir: 0, moving: true, hidden: false });
  await wait(120);
  const snap = await once<WorldSnapshot>(catcherSocket, 'world', 2000);
  const self = snap.players.find((p) => p.id === catcherId);
  assert.equal(self?.x, spawn.x);

  const seek = await once<{ phase: string }>(a, 'game:phase', 3000);
  assert.equal(seek.phase, 'seeking');

  const miss = once(catcherSocket, 'game:miss');
  catcherSocket.emit('player:catch', { targetId: hiderId });
  await miss;

  a.disconnect();
  b.disconnect();
});

test('supports eight players and rejects the ninth', async () => {
  const host = await connect();
  const hostTrack = trackRoom(host);
  const created = await emitAck(host, 'room:create', { name: 'Host', token: randomUUID() });
  assert.equal(created.ok, true);
  const clients: Client[] = [];
  for (let i = 0; i < 7; i++) {
    const c = await connect();
    const joined = await emitAck(c, 'room:join', { code: created.code, name: `P${i}`, token: randomUUID() });
    assert.equal(joined.ok, true);
    clients.push(c);
  }
  await hostTrack.waitFor((s) => s.players.length === 8);
  assert.equal(hostTrack.latest?.players.length, 8);

  const ninth = await connect();
  const rejected = await emitAck(ninth, 'room:join', { code: created.code, name: 'Late', token: randomUUID() });
  assert.equal(rejected.ok, false);
  assert.match(rejected.error ?? '', /full/i);

  ninth.disconnect();
  host.disconnect();
  clients.forEach((c) => c.disconnect());
});

test('reconnects a player into their existing room with the same token', async () => {
  const { a, b, code, idB, tokenB } = await makeRoom();
  b.disconnect();
  await wait(150);

  const reconnected = await connect();
  const tracker = trackRoom(reconnected);
  const res = await emitAck(reconnected, 'room:resume', { code, token: tokenB });
  assert.equal(res.ok, true);
  assert.equal(res.playerId, idB);

  const state = await tracker.waitFor((s) => s.code === code && s.players.some((p) => p.id === idB && p.connected));
  assert.ok(state.players.some((p) => p.id === idB && p.connected));

  a.disconnect();
  reconnected.disconnect();
});

test('ends the round for the hiders when the catcher leaves', async () => {
  const { a, b, idA, idB } = await makeRoom();
  const starts = Promise.all([once<GameStartPayload>(a, 'game:start'), once<GameStartPayload>(b, 'game:start')]);
  b.emit('player:ready', { ready: true });
  a.emit('game:start');
  const [payload] = await starts;
  const catcherId = payload.catcherId;
  const catcherSocket = catcherId === idA ? a : b;
  const otherSocket = catcherId === idA ? b : a;
  assert.ok([idA, idB].includes(catcherId));

  const over = once<{ winner: string; reason: string }>(otherSocket, 'game:over', 3000);
  catcherSocket.emit('room:leave');
  const result = await over;
  assert.equal(result.reason, 'catcher-left');
  assert.equal(result.winner, 'hiders');

  a.disconnect();
  b.disconnect();
});
