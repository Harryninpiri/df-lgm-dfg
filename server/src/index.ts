import http from 'http';
import express from 'express';
import path from 'node:path';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/types.js';
import { GameEngine } from './gameEngine.js';
import { PersistenceStore } from './persistence.js';
import { DemoSimulator } from './demoSimulator.js';
import { TikTokBridge } from './tiktokBridge.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();

app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  allowRequest: (request, callback) => {
    const origin = request.headers.origin;
    const localOrigins = [PORT, 5173].flatMap((port) =>
      ['localhost', '127.0.0.1', '[::1]'].map((host) => 'http://' + host + ':' + port)
    );
    callback(null, !origin || localOrigins.includes(origin));
  },
  transports: ['websocket', 'polling'],
});

const engine = new GameEngine(
  (snapshot) => {
    io.emit('game:state', snapshot);
  },
  (event) => {
    io.emit('game:event', event);
  },
  new PersistenceStore()
);

const demo = new DemoSimulator(engine);
const tiktok = new TikTokBridge(engine);

// 1-second server tick to expire temporary shields/mendil/boosts and advance rounds
setInterval(() => {
  engine.tick();
}, 1000);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    status: engine.getConnectionStatus(),
    players: engine.getSnapshot().players.length,
  });
});

const clientDist = path.resolve('../client/dist');
app.use(express.static(clientDist));
app.get('/yayin', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));

const isText = (value: unknown, limit = 128): value is string =>
  typeof value === 'string' && value.length <= limit;
const giftActions = ['rose', 'finger_heart', 'perfume', 'donut', 'cap_mustache', 'hand_hearts', 'sunglasses', 'galaxy', 'other'];
const intensities = ['low', 'medium', 'chaos'];
const isOneOf = (value: unknown, options: string[]) => typeof value === 'string' && options.includes(value);
const isBridgeUrl = (value: unknown) => {
  if (value === undefined || value === '') return true;
  if (!isText(value, 2048)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'wss:' || (url.protocol === 'ws:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  } catch {
    return false;
  }
};
const optionalText = (value: unknown) => value === undefined || isText(value);
let sourceRequest = 0;

io.on('connection', (socket) => {
  socket.emit('game:state', engine.getSnapshot());
  if (socket.handshake.auth.view === 'broadcast') return;

  socket.use(([event, payload], next) => {
    if (['disconnect:tiktok', 'demo:stop', 'game:next_round', 'streamer:confetti', 'streamer:clear_stage', 'streamer:clear_queue', 'streamer:trigger_bonus', 'streamer:start_duel'].includes(event)) {
      next();
      return;
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
    const data = payload as Record<string, unknown>;
    let valid = false;
    switch (event) {
      case 'connect:tiktok':
        valid = isText(data.username) && isBridgeUrl(data.wsBridgeUrl);
        break;
      case 'demo:start':
      case 'demo:intensity':
        valid = isOneOf(data.intensity, intensities);
        break;
      case 'game:set_mode':
        valid = isOneOf(data.mode, ['tek_halay', 'kiz_oglan', 'memleket']);
        break;
      case 'game:set_theme':
        valid = isOneOf(data.theme, ['koy_meydani', 'kir_dugunu', 'bogaz_yalisi', 'yayla_kisi']);
        break;
      case 'game:set_round_duration':
        valid = typeof data.seconds === 'number' && Number.isFinite(data.seconds);
        break;
      case 'streamer:greet':
        valid = optionalText(data.username) && optionalText(data.text);
        break;
      case 'streamer:ban_user':
      case 'streamer:unban_user':
        valid = isText(data.username);
        break;
      case 'streamer:set_gift_overrides':
        valid = isOneOf(data.action, giftActions) && Array.isArray(data.keywords) &&
          data.keywords.length <= 20 && data.keywords.every((keyword) => isText(keyword));
        break;
      case 'streamer:test_gift':
        valid = isOneOf(data.giftAction, giftActions) && optionalText(data.username) &&
          (data.repeatCount === undefined || (typeof data.repeatCount === 'number' &&
            Number.isInteger(data.repeatCount) && data.repeatCount >= 1 && data.repeatCount <= 100));
        break;
      case 'streamer:test_chat':
        valid = optionalText(data.username) && isText(data.comment, 500);
        break;
    }
    if (valid) next();
  });

  socket.on('connect:tiktok', async ({ username, wsBridgeUrl }) => {
    sourceRequest += 1;
    const wasDemo = demo.isRunning();
    demo.stop();
    if (wasDemo || engine.getConnectionStatus().mode === 'idle') engine.resetSession();
    await tiktok.connect(username, wsBridgeUrl);
  });

  socket.on('disconnect:tiktok', async () => {
    sourceRequest += 1;
    await tiktok.disconnect();
  });

  socket.on('demo:start', async ({ intensity }) => {
    const request = ++sourceRequest;
    if (!demo.isRunning()) {
      await tiktok.disconnect();
      if (request !== sourceRequest) return;
      engine.resetSession();
    }
    demo.start(intensity);
  });

  socket.on('demo:stop', () => {
    sourceRequest += 1;
    demo.stop();
  });

  socket.on('demo:intensity', ({ intensity }) => {
    demo.setIntensity(intensity);
  });

  socket.on('game:set_mode', ({ mode }) => {
    engine.setMode(mode);
  });

  socket.on('game:set_theme', ({ theme }) => {
    engine.setTheme(theme);
  });

  socket.on('game:next_round', () => {
    engine.finishRound();
  });

  socket.on('game:set_round_duration', ({ seconds }) => {
    engine.setRoundDuration(seconds);
  });

  socket.on('streamer:confetti', () => {
    engine.triggerStreamerConfetti();
  });

  socket.on('streamer:clear_stage', () => {
    engine.clearStage();
  });

  socket.on('streamer:clear_queue', () => {
    engine.clearQueue();
  });

  socket.on('streamer:trigger_bonus', () => {
    engine.triggerBonusRound();
  });

  socket.on('streamer:greet', ({ username, text }) => {
    engine.triggerStreamerGreet(username, text);
  });

  socket.on('streamer:start_duel', () => {
    engine.startDuel();
  });

  socket.on('streamer:ban_user', ({ username }) => {
    engine.banUser(username);
  });

  socket.on('streamer:unban_user', ({ username }) => {
    engine.unbanUser(username);
  });

  socket.on('streamer:set_gift_overrides', ({ action, keywords }) => {
    engine.setGiftOverrides(action, keywords);
  });

  socket.on('streamer:test_gift', ({ giftAction, username, repeatCount }) => {
    if (!demo.isRunning()) return;
    engine.triggerTestGift(giftAction, username || 'YayinciTest', repeatCount || 1);
  });

  socket.on('streamer:test_chat', ({ username, comment }) => {
    if (!demo.isRunning()) return;
    const uname = (username || 'Misafir34').replace(/^@/, '');
    engine.handleChat(`manual_${uname.toLowerCase()}`, uname, uname, comment, 15);
  });
});

httpServer.listen(PORT, 'localhost', () => {
  console.log(`[Memleket Düğünü] Server listening on http://localhost:${PORT}`);
  demo.start('medium');
});
