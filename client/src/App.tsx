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
  MusicTrack,
  ServerToClientEvents,
  VisualEvent,
} from '@shared/types';
import type { StageReaction } from './scene/HalayDancer';
import { GameEngine } from '../../server/src/gameEngine.js';
import { DemoSimulator } from '../../server/src/demoSimulator.js';
import { WeddingStage } from './scene/WeddingStage';
import { GameHud } from './components/GameHud';
import { StreamerPanel } from './components/StreamerPanel';
import { soundEngine } from './audio/soundEngine';
import { ttsEngine } from './audio/ttsEngine';

const PUBLIC_DEMO = import.meta.env.MODE === 'public';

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
  doublePointsUntil: 0,
  bonusRoundEndsAt: 0,
  fortuneWheel: null,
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
  joinQueueCount: 0,
  queuedEvents: [],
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
  const broadcast = PUBLIC_DEMO || window.location.pathname.replace(/\/$/, '') === '/yayin';
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const send = <Event extends keyof ClientToServerEvents,>(
    event: Event, ...args: Parameters<ClientToServerEvents[Event]>
  ) => {
    const socket = socketRef.current;
    if (socket?.connected) socket.emit(event, ...args);
  };
  const [gameState, setGameState] = useState<GameStateSnapshot>(INITIAL_STATE);
  const [banners, setBanners] = useState<BannerAlert[]>([]);
  const [recentEvents, setRecentEvents] = useState<VisualEvent[]>([]);
  const [quality, setQuality] = useState<GraphicsQuality>('pc_pro');
  const [audioReady, setAudioReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [reaction, setReaction] = useState<StageReaction | null>(null);
  const [muted, setMuted] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [autoCamera, setAutoCamera] = useState(true);
  const [musicTrack, setMusicTrack] = useState<MusicTrack>('halay');
  const [latestEvent, setLatestEvent] = useState<VisualEvent | null>(null);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [fireworkBurstKey, setFireworkBurstKey] = useState(0);
  const [shatterBurstKey, setShatterBurstKey] = useState(0);

  useEffect(() => {
    soundEngine.setMusicLoop(true);
    return () => soundEngine.setMusicLoop(false);
  }, []);

  useEffect(() => {
    soundEngine.setBand(
      Boolean(gameState.roles.davulcu),
      Boolean(gameState.roles.zurnaci),
      gameState.effects.speedBoostUntil > Date.now(),
    );
  }, [gameState.roles.davulcu, gameState.roles.zurnaci, gameState.effects.speedBoostUntil]);

  useEffect(() => {
    const bannerTimers = new Set<number>();
    const receiveEvent = (ev: VisualEvent) => {
      if (!ev.isStreakProgress) {
        setRecentEvents((prev) => [ev, ...prev].slice(0, 6));
        setLatestEvent(ev);
      }

      if (ev.crowdReaction) {
        setReaction({ kind: ev.crowdReaction, username: ev.username, startedAt: performance.now() });
      }

      if (ev.banner) {
        const banner = ev.banner;
        setBanners((prev) => [banner, ...prev].slice(0, 3));
        const timer = window.setTimeout(() => {
          bannerTimers.delete(timer);
          setBanners((prev) => prev.filter((b) => b.id !== banner.id));
        }, 4200);
        bannerTimers.add(timer);
      }

      if (ev.soundCue) {
        soundEngine.playCue(ev.soundCue);
      }

      if (ev.ttsText) {
        ttsEngine.speak(
          ev.ttsText,
          ev.type === 'fireworks' || ev.type === 'announcement' || Boolean(ev.isHalayJoin)
        );
      }

      if (ev.type === 'confetti' || ev.giftAction === 'galaxy' || ev.crowdReaction === 'applause') {
        setConfettiBurstKey((k) => k + 1);
      }
      if (ev.type === 'fireworks' || ev.giftAction === 'galaxy') {
        setFireworkBurstKey((k) => k + 1);
      }
      if (ev.type === 'shield_break') {
        setShatterBurstKey((k) => k + 1);
      }
    };

    const clearBanners = () => bannerTimers.forEach((timer) => window.clearTimeout(timer));
    if (PUBLIC_DEMO) {
      const engine = new GameEngine(setGameState, receiveEvent, {
        getStats: () => INITIAL_STATE.persistentStats,
        recordGift: () => {},
        recordRoundCompleted: () => {},
      });
      const demo = new DemoSimulator(engine);
      demo.start('medium');
      setConnected(true);
      const tick = window.setInterval(() => engine.tick(), 1000);
      return () => {
        clearBanners();
        window.clearInterval(tick);
        demo.stop();
        engine.resetSession();
      };
    }

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io('/', {
      transports: ['websocket', 'polling'],
      auth: { view: broadcast ? 'broadcast' : 'panel' },
    });
    socketRef.current = socket;
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('game:state', setGameState);
    socket.on('game:event', receiveEvent);

    return () => {
      clearBanners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [broadcast]);

  // Global keyboard shortcuts (F1: Konfeti, F2: Selamla, F3: Spiker, F4: Sonraki Tur, F6: Oto Kamera)
  useEffect(() => {
    if (broadcast) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'F1') {
        e.preventDefault();
        send('streamer:confetti');
      } else if (e.key === 'F2') {
        e.preventDefault();
        send('streamer:greet', { username: gameState.lastJoinedUsername ?? undefined });
      } else if (e.key === 'F3') {
        e.preventDefault();
        setTtsEnabled((prev) => {
          const next = !prev;
          return next;
        });
      } else if (e.key === 'F4') {
        e.preventDefault();
        send('game:next_round');
      } else if (e.key === 'F6') {
        e.preventDefault();
        setAutoCamera((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audioReady, broadcast, gameState.lastJoinedUsername]);

  const handleToggleMute = () => {
    soundEngine.unlock();
    if (!audioReady) {
      setAudioReady(true);
      ttsEngine.setEnabled(ttsEnabled);
      return;
    }
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.startHalayRhythm();
  };

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
  };

  useEffect(() => {
    ttsEngine.setEnabled(audioReady && ttsEnabled);
  }, [audioReady, ttsEnabled]);

  return (
    <div className={broadcast ? 'grid h-dvh w-full place-items-center overflow-hidden bg-black' : "min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_#1d143b_0%,_#0b0e1d_60%)] px-3 py-4 text-white lg:px-6"}>
      <div className={broadcast ? 'contents' : "mx-auto flex max-w-6xl flex-col items-center justify-center gap-6 lg:flex-row lg:items-start"}>
        {/* 9:16 VERTICAL BROADCAST FRAME */}
        <div className="relative flex flex-col items-center">
          <div className={broadcast ? 'relative aspect-[9/16] w-[min(100vw,56.25dvh)] overflow-hidden bg-[#110c21] text-white' : "relative aspect-[9/16] h-[min(90vh,840px)] max-h-[840px] w-auto overflow-hidden rounded-[34px] border-[4px] border-slate-700/80 bg-[#110c21] shadow-[0_0_60px_rgba(236,72,153,0.22)] ring-1 ring-white/15"}>
            <WeddingStage
              gameState={gameState}
              quality={quality}
              autoCamera={autoCamera}
              latestEvent={latestEvent}
              reaction={reaction}
              confettiBurstKey={confettiBurstKey}
              fireworkBurstKey={fireworkBurstKey}
              shatterBurstKey={shatterBurstKey}
            />
            <GameHud gameState={gameState} banners={banners} recentEvents={recentEvents} />
            {!connected && (
              <div role="status" className="absolute inset-x-0 bottom-12 z-20 bg-slate-950/90 px-3 py-2 text-center text-sm text-amber-300">
                Oyun sunucusuna bağlanılıyor…
              </div>
            )}
            {broadcast && !audioReady && (
              <button type="button" onClick={handleToggleMute} className="absolute bottom-3 right-3 z-20 rounded-full bg-slate-950/90 px-3 py-2 text-xs font-bold">
                Yayın sesini aç
              </button>
            )}
          </div>
        </div>

        {/* STREAMER CONTROL PANEL */}
        {!broadcast && <StreamerPanel
          gameState={gameState}
          quality={quality}
          setQuality={setQuality}
          muted={muted || !audioReady}
          onToggleMute={handleToggleMute}
          ttsEnabled={ttsEnabled}
          onToggleTts={handleToggleTts}
          autoCamera={autoCamera}
          onToggleAutoCamera={() => setAutoCamera((v) => !v)}
          musicTrack={musicTrack}
          onSelectMusicTrack={(track) => {
            soundEngine.unlock();
            setMusicTrack(track);
            soundEngine.setTrack(track);
          }}
          onConnectTikTok={(username, wsBridgeUrl) =>
            send('connect:tiktok', { username, wsBridgeUrl })
          }
          onDisconnectTikTok={() => send('disconnect:tiktok')}
          onStartDemo={(intensity: DemoIntensity) =>
            send('demo:start', { intensity })
          }
          onStopDemo={() => send('demo:stop')}
          onSetDemoIntensity={(intensity: DemoIntensity) =>
            send('demo:intensity', { intensity })
          }
          onSetMode={(mode: GameMode) => send('game:set_mode', { mode })}
          onSetTheme={(theme) => send('game:set_theme', { theme })}
          onNextRound={() => send('game:next_round')}
          onSetRoundDuration={(seconds: number) =>
            send('game:set_round_duration', { seconds })
          }
          onConfetti={() => send('streamer:confetti')}
          onClearStage={() => send('streamer:clear_stage')}
          onClearQueue={() => send('streamer:clear_queue')}
          onTriggerBonus={() => send('streamer:trigger_bonus')}
          onGreet={(username?: string) => send('streamer:greet', { username })}
          onStartDuel={() => send('streamer:start_duel')}
          onBanUser={(username: string) => send('streamer:ban_user', { username })}
          onUnbanUser={(username: string) => send('streamer:unban_user', { username })}
          onSetGiftOverrides={(action, keywords) =>
            send('streamer:set_gift_overrides', { action, keywords })
          }
          onTestGift={(giftAction: GiftActionType, username?: string) =>
            send('streamer:test_gift', { giftAction, username: username || 'YayinciTest' })
          }
          onTestChat={(username: string, comment: string) =>
            send('streamer:test_chat', { username, comment })
          }
        />}
      </div>
    </div>
  );
}

export default App;
