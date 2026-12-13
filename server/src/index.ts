import http from 'node:http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { Server } from 'socket.io';
import { SatGame } from './game.js';
import type { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@sat/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3001);
// Render (and every container host) routes traffic to the container interface,
// so the listener must not be bound to loopback only.
const HOST = process.env.HOST || '0.0.0.0';
const DIST = path.resolve(__dirname, '../../client/dist');
const INDEX_HTML = path.join(DIST, 'index.html');

const app = express();
app.disable('x-powered-by');
// Render terminates TLS at its edge proxy; trust its X-Forwarded-* headers so
// req.protocol / req.ip are correct for logging and redirects.
app.set('trust proxy', 1);

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    ok: true,
    game: 'SAT',
    map: 'infopark-phase1',
    env: IS_PROD ? 'production' : 'development',
    uptime: Math.round(process.uptime()),
  });
});

// Unknown API routes must answer with JSON, never with the SPA shell.
app.use('/api', (req: Request, res: Response) => {
  res.status(404).json({ error: { code: 'not_found', message: `No API route for ${req.method} ${req.originalUrl}` } });
});

app.use(
  express.static(DIST, {
    index: false,
    // Vite emits content-hashed files under /assets, so those can be cached
    // forever; everything else is revalidated.
    setHeaders: (res, filePath) => {
      if (filePath.includes(`${path.sep}assets${path.sep}`) && !filePath.endsWith('.png')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    },
  }),
);

// SPA fallback. Express 5's router rejects the old '*' path pattern, so this is
// a plain terminal middleware rather than a wildcard route.
app.use((_req, res, next) => {
  if (!existsSync(INDEX_HTML)) {
    next();
    return;
  }
  // The shell must never be cached: a stale index.html points at deleted
  // hashed bundles after the next deploy.
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(INDEX_HTML, (err) => {
    if (err) next(err);
  });
});

app.use((_req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(JSON.stringify({ level: 'error', msg: 'request failed', error: err.message }));
  if (res.headersSent) return;
  res.status(500).json({ error: { code: 'internal_error', message: 'Internal server error' } });
});

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
  // Production is same-origin: no CORS entry needed, and none is granted.
  // The Vite dev server is a different port, so it is allowed in development.
  cors: IS_PROD ? undefined : { origin: true, credentials: true },
  // Render's proxy allows WebSockets, but keep polling as a fallback path.
  transports: ['websocket', 'polling'],
  pingInterval: 20000,
  pingTimeout: 25000,
});

const game = new SatGame(io);
io.on('connection', (socket) => game.register(socket));

httpServer.listen(PORT, HOST, () => {
  console.log(
    JSON.stringify({
      level: 'info',
      msg: 'SAT server listening',
      url: `http://${HOST}:${PORT}`,
      env: IS_PROD ? 'production' : 'development',
      staticDir: existsSync(INDEX_HTML) ? DIST : 'missing (client not built)',
    }),
  );
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ level: 'info', msg: 'shutting down', signal }));
  game.dispose();
  io.close();
  httpServer.close(() => process.exit(0));
  // Render kills the container after 30s; do not hang a deploy waiting on it.
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
