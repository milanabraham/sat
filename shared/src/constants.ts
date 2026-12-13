export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;

export const HIDING_MS = 20_000;
export const SEEKING_MS = 600_000;

/** World units per second for every player. */
export const PLAYER_SPEED = 196;
export const PLAYER_RADIUS = 13;

/** A catcher can tag a hider inside this distance (world units). */
export const CATCH_RADIUS = 74;
/** A hiding hider becomes visible to the catcher inside this distance. */
export const REVEAL_RADIUS = 158;
export const CATCH_COOLDOWN_MS = 850;

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECONNECT_GRACE_MS = 45_000;

/** How often the client sends its own position. */
export const CLIENT_POSITION_HZ = 20;
/** How often the server broadcasts the world snapshot. */
export const NET_TICK_MS = 100;
export const SERVER_TICK_MS = 250;

export const PLAYER_COLORS = [
  '#ef6f5b',
  '#4fb3d9',
  '#f2b53c',
  '#8f7ce0',
  '#66c48a',
  '#e879b9',
  '#56c6c2',
  '#f09a4b',
];

export const BUSH_HIDE_PADDING = 6;
