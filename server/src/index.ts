import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/types.js';
import { GameEngine } from './gameEngine.js';
import { DemoSimulator } from './demoSimulator.js';
import { TikTokBridge } from './tiktokBridge.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

const engine = new GameEngine(
  (snapshot) => {
    io.emit('game:state', snapshot);
  },
  (event) => {
    io.emit('game:event', event);
  }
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

io.on('connection', (socket) => {
  socket.emit('game:state', engine.getSnapshot());

  socket.on('connect:tiktok', async ({ username, wsBridgeUrl }) => {
    demo.stop();
    await tiktok.connect(username, wsBridgeUrl);
  });

  socket.on('disconnect:tiktok', async () => {
    await tiktok.disconnect();
  });

  socket.on('demo:start', async ({ intensity }) => {
    await tiktok.disconnect();
    demo.start(intensity || 'medium');
  });

  socket.on('demo:stop', () => {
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
    engine.triggerTestGift(giftAction, username || 'YayinciTest', repeatCount || 1);
  });

  socket.on('streamer:test_chat', ({ username, comment }) => {
    const uname = (username || 'Misafir34').replace(/^@/, '');
    engine.handleChat(`manual_${uname.toLowerCase()}`, uname, uname, comment, 15);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[Memleket Düğünü] Server listening on http://localhost:${PORT}`);
  // Auto-start Demo in medium intensity if desired? Keep idle or let user click "Ücretsiz Demo Başlat".
  // Actually starting demo automatically on boot makes the preview stage immediately lively!
  // Let's auto-start demo in 'medium' mode so opening localhost:5173 shows live halay right away,
  // and streamer can stop it or connect real TikTok @username at any time.
  demo.start('medium');
});
