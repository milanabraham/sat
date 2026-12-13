export type Role = 'hider' | 'catcher' | 'spectator';
export type Phase = 'lobby' | 'hiding' | 'seeking' | 'ended';
export type Winner = 'catcher' | 'hiders';
export type RoundEndReason = 'all-caught' | 'time-up' | 'catcher-left';

export interface PlayerPublic {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  role: Role;
  alive: boolean;
  connected: boolean;
  host: boolean;
}

export interface RoomState {
  code: string;
  phase: Phase;
  players: PlayerPublic[];
  maxPlayers: number;
  catcherId: string | null;
  endsAt: number | null;
  serverTime: number;
  round: number;
}

export interface WorldPlayer {
  id: string;
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  hidden: boolean;
  alive: boolean;
}

export interface WorldSnapshot {
  players: WorldPlayer[];
  hiddenIds?: string[];
  t: number;
}

export interface GameStartPayload {
  phase: 'hiding' | 'seeking';
  endsAt: number;
  serverTime: number;
  catcherId: string;
  round: number;
  roles: Record<string, Role>;
  spawns: Record<string, { x: number; y: number }>;
  positions: Record<string, { x: number; y: number }>;}

export interface PhasePayload {
  phase: Phase;
  endsAt: number | null;
  serverTime: number;
}

export interface CaughtPayload {
  hiderId: string;
  catcherId: string;
  survivors: number;
  x: number;
  y: number;
}

export interface RoundOverPayload {
  winner: Winner;
  reason: RoundEndReason;
  caughtIds: string[];
  survivorIds: string[];
  catcherId: string | null;
}

export interface ErrorPayload {
  code: string;
  message: string;
}

export interface InterServerEvents {
  // reserved for socket.io typing
}

export interface SocketData {
  playerId?: string;
  roomCode?: string;
}

export interface Ack {
  ok: boolean;
  error?: string;
  code?: string;
  playerId?: string;
  token?: string;
}

export interface PositionInput {
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  hidden: boolean;
}

export interface ClientToServerEvents {
  'room:create': (payload: { name: string; token: string }, ack: (res: Ack) => void) => void;
  'room:join': (payload: { code: string; name: string; token: string }, ack: (res: Ack) => void) => void;
  'room:resume': (payload: { code: string; token: string }, ack: (res: Ack) => void) => void;
  'room:leave': () => void;
  'player:ready': (payload: { ready: boolean }) => void;
  'game:start': () => void;
  'game:rematch': () => void;
  'player:pos': (payload: PositionInput) => void;
  'player:catch': (payload: { targetId?: string }) => void;
  'player:name': (payload: { name: string }) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  'game:start': (payload: GameStartPayload) => void;
  'game:phase': (payload: PhasePayload) => void;
  'world': (snapshot: WorldSnapshot) => void;
  'game:caught': (payload: CaughtPayload) => void;
  'game:over': (payload: RoundOverPayload) => void;
  'game:miss': () => void;
  'pos:correct': (payload: { x: number; y: number }) => void;
  'room:closed': (payload: { reason: string }) => void;
  'error:msg': (payload: ErrorPayload) => void;
}
