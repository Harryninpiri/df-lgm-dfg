import { useState } from 'react';
import {
  Crown,
  Gift,
  Mic,
  MicOff,
  Monitor,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  Swords,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  DemoIntensity,
  GameMode,
  GameStateSnapshot,
  GiftActionType,
  GraphicsQuality,
  SceneTheme,
} from '@shared/types';

interface StreamerPanelProps {
  gameState: GameStateSnapshot;
  quality: GraphicsQuality;
  setQuality: (q: GraphicsQuality) => void;
  muted: boolean;
  onToggleMute: () => void;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  autoCamera: boolean;
  onToggleAutoCamera: () => void;
  onConnectTikTok: (username: string, wsBridgeUrl?: string) => void;
  onDisconnectTikTok: () => void;
  onStartDemo: (intensity: DemoIntensity) => void;
  onStopDemo: () => void;
  onSetDemoIntensity: (intensity: DemoIntensity) => void;
  onSetMode: (mode: GameMode) => void;
  onSetTheme: (theme: SceneTheme) => void;
  onNextRound: () => void;
  onSetRoundDuration: (seconds: number) => void;
  onConfetti: () => void;
  onGreet: (username?: string) => void;
  onStartDuel: () => void;
  onBanUser: (username: string) => void;
  onUnbanUser: (username: string) => void;
  onSetGiftOverrides: (action: GiftActionType, keywords: string[]) => void;
  onTestGift: (action: GiftActionType) => void;
  onTestChat: (username: string, comment: string) => void;
}

const TEST_GIFTS: Array<{ action: GiftActionType; label: string; hint: string; color: string }> = [
  { action: 'rose', label: '🌹 Gül', hint: 'Zurnacı', color: 'hover:border-rose-500/60' },
  { action: 'finger_heart', label: '🫰 Parmak Kalp', hint: 'Davulcu + Hız', color: 'hover:border-orange-500/60' },
  { action: 'perfume', label: '🧴 Parfüm', hint: 'Gelin', color: 'hover:border-pink-500/60' },
  { action: 'donut', label: '🍩 Donut', hint: 'Damat', color: 'hover:border-sky-500/60' },
  { action: 'cap_mustache', label: '🎩 Şapka & Bıyık', hint: 'Mendil Kap 60s', color: 'hover:border-amber-500/60' },
  { action: 'hand_hearts', label: '🫶 El Kalpleri', hint: 'Kapı Tut', color: 'hover:border-emerald-500/60' },
  { action: 'sunglasses', label: '🕶️ Güneş Gözlüğü', hint: 'Kapıyı Aç', color: 'hover:border-cyan-500/60' },
  { action: 'galaxy', label: '🌌 Galaksi', hint: 'Düğün Alayı', color: 'hover:border-fuchsia-500/60' },
];

export function StreamerPanel({
  gameState,
  quality,
  setQuality,
  muted,
  onToggleMute,
  ttsEnabled,
  onToggleTts,
  autoCamera,
  onToggleAutoCamera,
  onConnectTikTok,
  onDisconnectTikTok,
  onStartDemo,
  onStopDemo,
  onSetDemoIntensity,
  onSetMode,
  onSetTheme,
  onNextRound,
  onSetRoundDuration,
  onConfetti,
  onGreet,
  onStartDuel,
  onBanUser,
  onUnbanUser,
  onSetGiftOverrides,
  onTestGift,
  onTestChat,
}: StreamerPanelProps) {
  const [tiktokUser, setTiktokUser] = useState('ozurludiyeyorumladim');
  const [wsBridgeUrl, setWsBridgeUrl] = useState('');
  const [showBridgeInput, setShowBridgeInput] = useState(false);
  const [testUser, setTestUser] = useState('Ebru46');
  const [testComment, setTestComment] = useState('!34 hayde halaya!');
  const [banInput, setBanInput] = useState('');
  const [overrideAction, setOverrideAction] = useState<GiftActionType>('rose');
  const [overrideKeywords, setOverrideKeywords] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isLive = gameState.connection.mode === 'live';
  const isConnecting = gameState.connection.mode === 'connecting';
  const isDemo = gameState.connection.mode === 'demo';

  const roleName = (id: string | null) => {
    if (!id) return '—';
    const p = gameState.players.find((pl) => pl.id === id);
    return p ? `@${p.username}` : '—';
  };

  return (
    <aside className="flex w-full max-w-[440px] flex-col gap-3 rounded-2xl border border-white/10 bg-[#11162b]/90 p-4 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <a href="/yayin" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-violet-500/20 px-3 py-2 text-center text-xs font-bold text-violet-200">
        Yayın sahnesini ayrı aç
      </a>
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h1 className="text-lg font-black tracking-tight text-white">Yayıncı Kontrol Paneli</h1>
          <p className="text-xs text-slate-400">TikTok Live & Demo Simülasyon Yönetimi</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleMute}
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            className={`rounded-lg border p-2 transition ${
              muted
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onToggleTts}
            title="Canlı Spiker (TTS)"
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
              ttsEnabled
                ? 'border-fuchsia-500/50 bg-fuchsia-500/20 text-fuchsia-200'
                : 'border-white/10 bg-white/5 text-slate-400'
            }`}
          >
            {ttsEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            Spiker
          </button>
          <button
            onClick={onToggleAutoCamera}
            title="Aksiyona Göre Otomatik Yönetmen Kamera"
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
              autoCamera
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-400'
            }`}
          >
            {autoCamera ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
            Kamera
          </button>
        </div>
      </div>

      {/* TikTok Live Connection */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <Radio className="h-3.5 w-3.5 text-rose-400" />
            TikTok Canlı Yayın Bağlantısı
          </span>
          <button
            type="button"
            onClick={() => setShowBridgeInput((v) => !v)}
            className="text-[11px] font-semibold text-indigo-300 hover:underline"
          >
            {showBridgeInput ? 'Köprü Gizle' : 'Euler/TikFinity WS?'}
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={tiktokUser}
            onChange={(e) => setTiktokUser(e.target.value)}
            placeholder="@kullanici_adi"
            className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-pink-500 focus:outline-none"
          />
          {isLive || isConnecting ? (
            <button
              onClick={onDisconnectTikTok}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              Kes
            </button>
          ) : (
            <button
              onClick={() => onConnectTikTok(tiktokUser.trim(), showBridgeInput ? wsBridgeUrl.trim() || undefined : undefined)}
              className="rounded-lg bg-gradient-to-r from-pink-500 to-rose-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-pink-600/25 hover:brightness-110"
            >
              Bağlan
            </button>
          )}
        </div>

        {showBridgeInput && (
          <input
            type="text"
            value={wsBridgeUrl}
            onChange={(e) => setWsBridgeUrl(e.target.value)}
            placeholder="ws://localhost:21213/ (İsteğe bağlı TikFinity / EulerStream WS)"
            className="mt-2 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        )}

        {gameState.connection.errorMessage && (
          <p className="mt-2 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-300 ring-1 ring-rose-500/30">
            {gameState.connection.errorMessage}
          </p>
        )}
      </div>

      {/* Demo Simulator */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-amber-300">Ücretsiz Demo / Simülasyon Motoru</span>
          {isDemo ? (
            <button
              onClick={onStopDemo}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-slate-700"
            >
              <Square className="h-3 w-3 fill-current" /> Durdur
            </button>
          ) : (
            <button
              onClick={() => onStartDemo(gameState.connection.demoIntensity)}
              className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-3 w-3 fill-current" /> Demo Başlat
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['low', 'Düşük'],
            ['medium', 'Orta'],
            ['chaos', 'Kaos 🔥'],
          ] as Array<[DemoIntensity, string]>).map(([val, label]) => (
            <button
              key={val}
              onClick={() => onSetDemoIntensity(val)}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                gameState.connection.demoIntensity === val
                  ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400'
                  : 'bg-white/5 text-slate-400 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Game Modes & Round Controls */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200">Oyun Modu</span>
          <div className="flex items-center gap-1">
            {[180, 300, 600].map((sec) => (
              <button
                key={sec}
                onClick={() => onSetRoundDuration(sec)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  gameState.roundDurationSec === sec
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10'
                }`}
              >
                {sec / 60}dk
              </button>
            ))}
            <button
              onClick={onNextRound}
              title="Turu Bitir ve Yeni Tur Başlat"
              className="ml-1 flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-white/20"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Turu Bitir
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['tek_halay', 'Tek Halay'],
            ['kiz_oglan', 'Kız - Oğlan'],
            ['memleket', 'Memleket (81)'],
          ] as Array<[GameMode, string]>).map(([modeKey, label]) => (
            <button
              key={modeKey}
              onClick={() => onSetMode(modeKey)}
              className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                gameState.mode === modeKey
                  ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Streamer Actions + 1v1 Duel + Shortcuts */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          onClick={onConfetti}
          title="Kısayol: F1"
          className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2 text-[11px] font-black text-slate-950 shadow hover:brightness-110"
        >
          <Sparkles className="h-3.5 w-3.5" /> Konfeti <span className="opacity-65">[F1]</span>
        </button>
        <button
          onClick={() => onGreet(gameState.lastJoinedUsername ?? undefined)}
          title="Kısayol: F2"
          className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-2 text-[11px] font-bold text-white shadow hover:brightness-110"
        >
          👋 Selam <span className="opacity-70">[F2]</span>
        </button>
        <button
          onClick={onStartDuel}
          disabled={Boolean(gameState.duel && !gameState.duel.winnerLabel)}
          className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 py-2 text-[11px] font-black text-white shadow hover:brightness-110 disabled:opacity-50"
        >
          <Swords className="h-3.5 w-3.5" /> 1v1 Düello
        </button>
      </div>

      {/* Scene Theme Selector (#10) */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2">
        <div className="mb-1.5 text-[11px] font-bold text-slate-300">Sahne Teması</div>
        <div className="grid grid-cols-4 gap-1">
          {([
            ['koy_meydani', '🏘️ Köy'],
            ['kir_dugunu', '🌿 Kır'],
            ['bogaz_yalisi', '🌊 Boğaz'],
            ['yayla_kisi', '❄️ Yayla'],
          ] as Array<[SceneTheme, string]>).map(([tKey, tLabel]) => (
            <button
              key={tKey}
              onClick={() => onSetTheme(tKey)}
              className={`rounded-lg py-1.5 text-[10px] font-bold transition ${
                gameState.theme === tKey
                  ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/60'
                  : 'bg-white/5 text-slate-400 hover:bg-white/10'
              }`}
            >
              {tLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Graphics Quality Selector */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-1.5">
        <button
          onClick={() => setQuality('mobile')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            quality === 'mobile' ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50' : 'text-slate-400'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" /> Mobil / 60 FPS
        </button>
        <button
          onClick={() => setQuality('pc_pro')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            quality === 'pc_pro' ? 'bg-pink-500/20 text-pink-300 ring-1 ring-pink-500/50' : 'text-slate-400'
          }`}
        >
          <Monitor className="h-3.5 w-3.5" /> PC Pro (Bloom)
        </button>
      </div>

      {/* Manual Gift & Chat Test Triggers */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Gift className="h-3.5 w-3.5 text-pink-400" />
          Tek Tıkla Hediye & Yorum Testi
        </div>

        <div className="mb-2 flex gap-1.5">
          <input
            type="text"
            value={testUser}
            onChange={(e) => setTestUser(e.target.value)}
            placeholder="@isim"
            className="w-24 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
          />
          <input
            type="text"
            value={testComment}
            onChange={(e) => setTestComment(e.target.value)}
            placeholder="Yorum (!34, kız, oğlan)"
            className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
          />
          <button
            onClick={() => onTestChat(testUser, testComment)}
            className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-sky-500"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {TEST_GIFTS.map((g) => (
            <button
              key={g.action}
              onClick={() => onTestGift(g.action)}
              className={`flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-left transition ${g.color} hover:bg-white/10`}
            >
              <span className="text-[11px] font-bold text-white">{g.label}</span>
              <span className="text-[9px] font-semibold text-slate-400">{g.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 6 Dynamic Roles Live Board */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Crown className="h-3.5 w-3.5" />
          Kürsüdeki 6 Özel Rol
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">👑 Halaybaşı:</span>{' '}
            <span className="font-bold text-amber-300">{roleName(gameState.roles.halaybasi)}</span>
          </div>
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">🎖️ Sağdıç:</span>{' '}
            <span className="font-bold text-rose-300">{roleName(gameState.roles.sagdic)}</span>
          </div>
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">👰 Gelin:</span>{' '}
            <span className="font-bold text-pink-300">{roleName(gameState.roles.gelin)}</span>
          </div>
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">🤵 Damat:</span>{' '}
            <span className="font-bold text-sky-300">{roleName(gameState.roles.damat)}</span>
          </div>
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">🥁 Davulcu:</span>{' '}
            <span className="font-bold text-orange-300">{roleName(gameState.roles.davulcu)}</span>
          </div>
          <div className="rounded bg-white/5 px-2 py-1">
            <span className="text-slate-400">🎶 Zurnacı:</span>{' '}
            <span className="font-bold text-emerald-300">{roleName(gameState.roles.zurnaci)}</span>
          </div>
        </div>
      </div>

      {/* Live Broadcast & All-Time Stats Card (#5 & #23) */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-200">
          <span>📊 Yayın İstatistikleri</span>
          <span className="text-[10px] text-amber-300">
            Toplam: {gameState.persistentStats.allTimeDiamonds.toLocaleString('tr-TR')} 💎
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
          <div className="rounded-lg bg-white/5 p-1.5">
            <div className="font-black text-amber-300">{gameState.sessionStats.totalDiamonds}</div>
            <div className="text-[9px] text-slate-400">Elmas</div>
          </div>
          <div className="rounded-lg bg-white/5 p-1.5">
            <div className="font-black text-sky-300">{gameState.sessionStats.uniqueViewers}</div>
            <div className="text-[9px] text-slate-400">Katılımcı</div>
          </div>
          <div className="rounded-lg bg-white/5 p-1.5">
            <div className="font-black text-emerald-300">{gameState.sessionStats.totalChats}</div>
            <div className="text-[9px] text-slate-400">Yorum</div>
          </div>
          <div className="rounded-lg bg-white/5 p-1.5">
            <div className="font-black text-rose-300">{gameState.sessionStats.totalLikes}</div>
            <div className="text-[9px] text-slate-400">Beğeni</div>
          </div>
        </div>
        {gameState.persistentStats.topDonors[0] && (
          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-300">
            <span>🏆 Tüm Zamanlar: @{gameState.persistentStats.topDonors[0].username}</span>
            <span className="font-bold text-amber-300">
              {gameState.persistentStats.topDonors[0].diamonds.toLocaleString('tr-TR')} 💎
            </span>
          </div>
        )}
      </div>

      {/* Collapsible Moderation (#24) & Custom Gift Mapping (#2) */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
        <button
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-bold text-slate-300 hover:text-white"
        >
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            Moderasyon & Özel Hediye Eşleme
          </span>
          <span className="text-[10px] text-slate-400">{showAdvanced ? 'Gizle ▲' : 'Aç ▼'}</span>
        </button>

        {showAdvanced && (
          <div className="mt-2.5 flex flex-col gap-2.5 border-t border-white/10 pt-2.5">
            {/* Ban User */}
            <div>
              <div className="mb-1 text-[10px] font-bold text-slate-400">Kullanıcı Engelle / Sustur</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={banInput}
                  onChange={(e) => setBanInput(e.target.value)}
                  placeholder="@kullanici"
                  className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (banInput.trim()) {
                      onBanUser(banInput.trim());
                      setBanInput('');
                    }
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                >
                  Engelle
                </button>
              </div>
              {gameState.bannedUsernames.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {gameState.bannedUsernames.map((u) => (
                    <button
                      key={u}
                      onClick={() => onUnbanUser(u)}
                      className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/35"
                    >
                      @{u} ✕
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Custom Gift Mapping */}
            <div>
              <div className="mb-1 text-[10px] font-bold text-slate-400">Özel Hediye Kelimesi Ekle</div>
              <div className="flex gap-1.5">
                <select
                  value={overrideAction}
                  onChange={(e) => setOverrideAction(e.target.value as GiftActionType)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-white"
                >
                  <option value="rose">Zurnacı</option>
                  <option value="finger_heart">Davulcu</option>
                  <option value="perfume">Gelin</option>
                  <option value="donut">Damat</option>
                  <option value="cap_mustache">Mendil Kap</option>
                  <option value="hand_hearts">Kapı Tut</option>
                  <option value="sunglasses">Kapıyı Aç</option>
                  <option value="galaxy">Düğün Alayı</option>
                </select>
                <input
                  type="text"
                  value={overrideKeywords}
                  onChange={(e) => setOverrideKeywords(e.target.value)}
                  placeholder="ör: panda, kalp"
                  className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
                />
                <button
                  onClick={() => {
                    const kws = overrideKeywords.split(',').map((s) => s.trim()).filter(Boolean);
                    onSetGiftOverrides(overrideAction, kws);
                    setOverrideKeywords('');
                  }}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-500"
                >
                  Kaydet
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
