import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  BannerAlert,
  ClientToServerEvents,
  DemoIntensity,
  GameMode,
  GameStateSnapshot,
  GiftActionType,
  GraphicsQuality,
  ServerToClientEvents,
  VisualEvent,
} from '@shared/types';
import { WeddingStage } from './scene/WeddingStage';
import { GameHud } from './components/GameHud';
import { StreamerPanel } from './components/StreamerPanel';
import { soundEngine } from './audio/soundEngine';
import { ttsEngine } from './audio/ttsEngine';

const INITIAL_STATE: GameStateSnapshot = {
  mode: 'memleket',
  theme: 'koy_meydani',
  roundNumber: 1,
  roundDurationSec: 300,
  roundEndsAt: Date.now() + 300_000,
  serverTime: Date.now(),
  lastJoinedUsername: null,
  players: [],
  roles: {
    halaybasi: null,
    sagdic: null,
    gelin: null,
    damat: null,
    davulcu: null,
    zurnaci: null,
  },
  agaPlayerId: null,
  teamScores: { kiz: 0, oglan: 0 },
  cityScores: [],
  effects: {
    speedBoostUntil: 0,
    mendilUntil: 0,
    mendilHolderId: null,
    shieldUntil: 0,
    weddingConvoyUntil: 0,
  },
  cozkuMeter: 0,
  cozkuFeverUntil: 0,
  duel: null,
  sessionStats: {
    totalDiamonds: 0,
    uniqueViewers: 0,
    totalChats: 0,
    totalLikes: 0,
    totalGifts: 0,
  },
  persistentStats: {
    allTimeDiamonds: 0,
    totalRounds: 0,
    topDonors: [],
    topCities: [],
  },
  bannedUsernames: [],
  giftOverrides: {},
  connection: {
    mode: 'idle',
    demoIntensity: 'medium',
    viewerCount: 0,
  },
  lastRoundSummary: null,
};

export function App() {
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const [gameState, setGameState] = useState<GameStateSnapshot>(INITIAL_STATE);
  const [banners, setBanners] = useState<BannerAlert[]>([]);
  const [recentEvents, setRecentEvents] = useState<VisualEvent[]>([]);
  const [quality, setQuality] = useState<GraphicsQuality>('pc_pro');
  const [muted, setMuted] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [autoCamera, setAutoCamera] = useState(true);
  const [latestEvent, setLatestEvent] = useState<VisualEvent | null>(null);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [fireworkBurstKey, setFireworkBurstKey] = useState(0);
  const [shatterBurstKey, setShatterBurstKey] = useState(0);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      soundEngine.startHalayRhythm();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io('/', {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('game:state', (snapshot) => {
      setGameState(snapshot);
    });

    socket.on('game:event', (ev) => {
      if (!ev.isStreakProgress) {
        setRecentEvents((prev) => [ev, ...prev].slice(0, 6));
        setLatestEvent(ev);
      }

      if (ev.banner) {
        const banner = ev.banner;
        setBanners((prev) => [banner, ...prev].slice(0, 3));
        window.setTimeout(() => {
          setBanners((prev) => prev.filter((b) => b.id !== banner.id));
        }, 4200);
      }

      if (ev.soundCue) {
        soundEngine.playCue(ev.soundCue);
      }

      if (ev.ttsText) {
        ttsEngine.speak(ev.ttsText, ev.type === 'fireworks' || ev.type === 'announcement');
      }

      if (ev.type === 'confetti' || ev.giftAction === 'galaxy') {
        setConfettiBurstKey((k) => k + 1);
      }
      if (ev.type === 'fireworks' || ev.giftAction === 'galaxy') {
        setFireworkBurstKey((k) => k + 1);
      }
      if (ev.type === 'shield_break') {
        setShatterBurstKey((k) => k + 1);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (F1: Konfeti, F2: Selamla, F3: Spiker, F4: Sonraki Tur, F6: Oto Kamera)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'F1') {
        e.preventDefault();
        socketRef.current?.emit('streamer:confetti');
      } else if (e.key === 'F2') {
        e.preventDefault();
        socketRef.current?.emit('streamer:greet', { username: gameState.lastJoinedUsername ?? undefined });
      } else if (e.key === 'F3') {
        e.preventDefault();
        setTtsEnabled((prev) => {
          const next = !prev;
          ttsEngine.setEnabled(next);
          return next;
        });
      } else if (e.key === 'F4') {
        e.preventDefault();
        socketRef.current?.emit('game:next_round');
      } else if (e.key === 'F6') {
        e.preventDefault();
        setAutoCamera((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState.lastJoinedUsername]);

  const handleToggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.startHalayRhythm();
  };

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    ttsEngine.setEnabled(next);
  };

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_#1d143b_0%,_#0b0e1d_60%)] px-3 py-4 text-white lg:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
        {/* 9:16 VERTICAL BROADCAST FRAME */}
        <div className="relative flex flex-col items-center">
          <div className="relative aspect-[9/16] h-[min(90vh,840px)] max-h-[840px] w-auto overflow-hidden rounded-[34px] border-[4px] border-slate-700/80 bg-[#110c21] shadow-[0_0_60px_rgba(236,72,153,0.22)] ring-1 ring-white/15">
            <WeddingStage
              gameState={gameState}
              quality={quality}
              autoCamera={autoCamera}
              latestEvent={latestEvent}
              confettiBurstKey={confettiBurstKey}
              fireworkBurstKey={fireworkBurstKey}
              shatterBurstKey={shatterBurstKey}
            />
            <GameHud gameState={gameState} banners={banners} recentEvents={recentEvents} />
          </div>
        </div>

        {/* STREAMER CONTROL PANEL */}
        <StreamerPanel
          gameState={gameState}
          quality={quality}
          setQuality={setQuality}
          muted={muted}
          onToggleMute={handleToggleMute}
          ttsEnabled={ttsEnabled}
          onToggleTts={handleToggleTts}
          autoCamera={autoCamera}
          onToggleAutoCamera={() => setAutoCamera((v) => !v)}
          onConnectTikTok={(username, wsBridgeUrl) =>
            socketRef.current?.emit('connect:tiktok', { username, wsBridgeUrl })
          }
          onDisconnectTikTok={() => socketRef.current?.emit('disconnect:tiktok')}
          onStartDemo={(intensity: DemoIntensity) =>
            socketRef.current?.emit('demo:start', { intensity })
          }
          onStopDemo={() => socketRef.current?.emit('demo:stop')}
          onSetDemoIntensity={(intensity: DemoIntensity) =>
            socketRef.current?.emit('demo:intensity', { intensity })
          }
          onSetMode={(mode: GameMode) => socketRef.current?.emit('game:set_mode', { mode })}
          onSetTheme={(theme) => socketRef.current?.emit('game:set_theme', { theme })}
          onNextRound={() => socketRef.current?.emit('game:next_round')}
          onSetRoundDuration={(seconds: number) =>
            socketRef.current?.emit('game:set_round_duration', { seconds })
          }
          onConfetti={() => socketRef.current?.emit('streamer:confetti')}
          onGreet={(username?: string) => socketRef.current?.emit('streamer:greet', { username })}
          onStartDuel={() => socketRef.current?.emit('streamer:start_duel')}
          onBanUser={(username: string) => socketRef.current?.emit('streamer:ban_user', { username })}
          onUnbanUser={(username: string) => socketRef.current?.emit('streamer:unban_user', { username })}
          onSetGiftOverrides={(action, keywords) =>
            socketRef.current?.emit('streamer:set_gift_overrides', { action, keywords })
          }
          onTestGift={(giftAction: GiftActionType) =>
            socketRef.current?.emit('streamer:test_gift', { giftAction, username: 'YayinciTest' })
          }
          onTestChat={(username: string, comment: string) =>
            socketRef.current?.emit('streamer:test_chat', { username, comment })
          }
        />
      </div>
    </div>
  );
}

export default App;
