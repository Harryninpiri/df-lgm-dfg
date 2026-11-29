import { useEffect, useState } from 'react';
import { Crown, Shield, Sparkles, Timer, Users, Zap } from 'lucide-react';
import type { BannerAlert, GameStateSnapshot, VisualEvent } from '@shared/types';

interface GameHudProps {
  gameState: GameStateSnapshot;
  banners: BannerAlert[];
  recentEvents: VisualEvent[];
}

function formatMMSS(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud({ gameState, banners, recentEvents }: GameHudProps) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const roundRemaining = Math.max(0, gameState.roundEndsAt - now);
  const mendilRemaining = Math.max(0, Math.ceil((gameState.effects.mendilUntil - now) / 1000));
  const shieldRemaining = Math.max(0, Math.ceil((gameState.effects.shieldUntil - now) / 1000));
  const speedRemaining = Math.max(0, Math.ceil((gameState.effects.speedBoostUntil - now) / 1000));
  const convoyRemaining = Math.max(0, Math.ceil((gameState.effects.weddingConvoyUntil - now) / 1000));
  const feverRemaining = Math.max(0, Math.ceil((gameState.cozkuFeverUntil - now) / 1000));
  const bonusRemaining = Math.max(
    0,
    Math.ceil((Math.max(gameState.bonusRoundEndsAt, gameState.doublePointsUntil) - now) / 1000)
  );
  const duelRemaining = gameState.duel
    ? Math.max(0, Math.ceil((gameState.duel.endsAt - now) / 1000))
    : 0;

  const agaPlayer = gameState.agaPlayerId
    ? gameState.players.find((p) => p.id === gameState.agaPlayerId)
    : null;

  const modeBadge =
    gameState.mode === 'tek_halay'
      ? 'Tek Halay'
      : gameState.mode === 'kiz_oglan'
        ? 'Kız - Oğlan'
        : 'Memleket';

  const top3Cities = gameState.cityScores.slice(0, 3);
  const top3Players = [...gameState.players]
    .sort((a, b) => b.diamonds - a.diamonds)
    .slice(0, 3);

  const kizScore = gameState.teamScores.kiz;
  const oglanScore = gameState.teamScores.oglan;
  const totalTeam = Math.max(1, kizScore + oglanScore);
  const kizPct = kizScore + oglanScore === 0 ? 50 : Math.min(90, Math.max(10, (kizScore / totalTeam) * 100));

  const halaybasiPlayer = gameState.roles.halaybasi
    ? gameState.players.find((p) => p.id === gameState.roles.halaybasi)
    : null;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 select-none">
      {/* TOP BAR & SCOREBOARD */}
      <div className="flex flex-col gap-1.5">
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-950/80 px-2 py-1 ring-1 ring-amber-400/40 backdrop-blur-md">
            <span className="bg-gradient-to-r from-amber-300 via-yellow-400 to-rose-400 bg-clip-text text-[11px] font-black tracking-tight text-transparent">
              MEMLEKET DÜĞÜNÜ
            </span>
            <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-bold text-amber-200">
              Tur {gameState.roundNumber}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <div className="flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-bold text-slate-100 ring-1 ring-white/15 backdrop-blur-md">
              <span>{modeBadge}</span>
              <span className="text-slate-400">•</span>
              <Users className="h-3 w-3 text-pink-400" />
              <span>{gameState.players.length}</span>
            </div>

            {gameState.connection.mode === 'live' ? (
              <div className="flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-black tracking-wider text-white shadow-lg shadow-rose-600/40">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                CANLI
              </div>
            ) : (
              <div className="flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[9px] font-black tracking-wider text-slate-950">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-950" />
                DEMO
              </div>
            )}
          </div>
        </div>

        {/* Mode-Specific Leaderboard + Timer */}
        <div className="flex items-center justify-between gap-1.5 rounded-xl bg-slate-950/80 px-2 py-1.5 ring-1 ring-white/15 backdrop-blur-md">
          {gameState.mode === 'memleket' && (
            <div className="flex flex-1 items-center gap-1 overflow-hidden">
              {top3Cities.length === 0 ? (
                <span className="text-[10px] text-slate-300">🌹 Gül at halaya katıl! (!34 yaz)</span>
              ) : (
                top3Cities.map((city, idx) => (
                  <div
                    key={city.plate}
                    className="flex items-center gap-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px]"
                  >
                    <span
                      className="rounded px-1 text-[9px] font-black text-white"
                      style={{ backgroundColor: city.color }}
                    >
                      {idx + 1}. {city.plate}
                    </span>
                    <span className="max-w-[56px] truncate font-bold text-white">{city.name}</span>
                    <span className="font-extrabold text-amber-300">{city.diamonds}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {gameState.mode === 'kiz_oglan' && (
            <div className="flex flex-1 flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-pink-400">👩 Kız Evi: {kizScore.toLocaleString('tr-TR')}</span>
                <span className="text-sky-400">{oglanScore.toLocaleString('tr-TR')} :Oğlan Evi 👨</span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/20">
                <div
                  className="bg-gradient-to-r from-pink-600 to-pink-400 transition-all duration-500"
                  style={{ width: `${kizPct}%` }}
                />
                <div className="flex-1 bg-gradient-to-r from-sky-400 to-blue-600 transition-all duration-500" />
              </div>
            </div>
          )}

          {gameState.mode === 'tek_halay' && (
            <div className="flex flex-1 items-center gap-1 overflow-hidden">
              {top3Players.length === 0 ? (
                <span className="text-[10px] text-slate-300">🌹 En az 1 Gül at halaya katıl!</span>
              ) : (
                top3Players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px]"
                  >
                    <span className="font-black text-amber-300">{idx + 1}.</span>
                    <span className="max-w-[60px] truncate font-semibold text-white">@{p.username}</span>
                    <span className="font-bold text-cyan-300">{p.diamonds}💎</span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-black text-amber-300">
            <Timer className="h-3 w-3" />
            <span>{formatMMSS(roundRemaining)}</span>
          </div>
        </div>

        {/* Last Joined + Active Halaybaşı & Status Buffs */}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] text-slate-200 ring-1 ring-white/10">
            Son katılan:{' '}
            <span className="font-bold text-amber-300">
              {gameState.lastJoinedUsername ? `@${gameState.lastJoinedUsername}` : 'Bekleniyor...'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {halaybasiPlayer && (
              <div className="flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[9px] font-black text-slate-950 shadow">
                <Crown className="h-2.5 w-2.5" />
                <span>@{halaybasiPlayer.username}</span>
                {mendilRemaining > 0 && <span>({mendilRemaining}s)</span>}
              </div>
            )}
            {speedRemaining > 0 && (
              <div className="flex items-center gap-0.5 rounded-full bg-orange-500 px-2 py-0.5 text-[9px] font-black text-white animate-pulse">
                <Zap className="h-2.5 w-2.5" />
                <span>2x HIZ {speedRemaining}s</span>
              </div>
            )}
            {shieldRemaining > 0 && (
              <div className="flex items-center gap-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black text-slate-950">
                <Shield className="h-2.5 w-2.5" />
                <span>KAPI TUT {shieldRemaining}s</span>
              </div>
            )}
            {convoyRemaining > 0 && (
              <div className="flex items-center gap-0.5 rounded-full bg-fuchsia-500 px-2 py-0.5 text-[9px] font-black text-white">
                <Sparkles className="h-2.5 w-2.5" />
                <span>DÜĞÜN ALAYI {convoyRemaining}s</span>
              </div>
            )}
            {(!gameState.effects.mendilHolderId || (mendilRemaining > 0 && mendilRemaining <= 10)) && (
              <div className="animate-pulse rounded-full bg-rose-500/90 px-2 py-0.5 text-[9px] font-black text-white shadow">
                {mendilRemaining > 0 ? `👑 Mendil Son ${mendilRemaining}s!` : '👑 Mendil Boşta! Şapka At'}
              </div>
            )}
            {gameState.joinQueueCount > 0 && (
              <div className="rounded-full bg-indigo-500/90 px-2 py-0.5 text-[9px] font-black text-white shadow">
                ⏳ Sırada: {gameState.joinQueueCount}
              </div>
            )}
            {bonusRemaining > 0 && (
              <div className="animate-pulse rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 px-2 py-0.5 text-[9px] font-black text-slate-950 shadow">
                ⚡ 2x ALTIN {bonusRemaining}s
              </div>
            )}
          </div>
        </div>

        {/* Coşku (Tap-Tap Like) Bar */}
        <div className="flex items-center gap-2 rounded-lg bg-slate-950/75 px-2 py-1 ring-1 ring-white/10 backdrop-blur-sm">
          <span className="shrink-0 text-[9px] font-black text-rose-300">
            {feverRemaining > 0 ? `🔥 COŞKU ATEŞİ ${feverRemaining}s` : '❤️ COŞKU'}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                feverRemaining > 0
                  ? 'animate-pulse bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-500'
                  : 'bg-gradient-to-r from-rose-500 to-amber-400'
              }`}
              style={{ width: `${feverRemaining > 0 ? 100 : gameState.cozkuMeter}%` }}
            />
          </div>
          <span className="w-7 text-right text-[9px] font-bold text-amber-200">
            {feverRemaining > 0 ? 'MAX' : `${gameState.cozkuMeter}%`}
          </span>
        </div>

        {/* Fortune Wheel Reward Card (#3) */}
        {gameState.fortuneWheel && (
          <div className="mx-auto mt-1 flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-fuchsia-700/95 via-purple-700/95 to-amber-600/95 px-3 py-1.5 shadow-2xl">
            <span className="animate-spin text-base">🎡</span>
            <div>
              <div className="text-[10px] font-black text-amber-200">
                ŞANS ÇARKI • @{gameState.fortuneWheel.sponsorName}
              </div>
              <div className="text-xs font-black text-white">{gameState.fortuneWheel.rewardLabel}</div>
            </div>
          </div>
        )}

        {/* Active 1v1 Duel Bar */}
        {gameState.duel && (
          <div className="rounded-xl border border-amber-400/50 bg-slate-950/85 px-2.5 py-1.5 shadow-lg backdrop-blur-md">
            <div className="mb-1 flex items-center justify-between text-[10px] font-black">
              <span className="text-rose-400">
                ⚔️ {gameState.duel.sideA.label} ({gameState.duel.sideA.score})
              </span>
              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] text-slate-950">
                {gameState.duel.winnerLabel ? `🏆 ${gameState.duel.winnerLabel}` : `${duelRemaining}s`}
              </span>
              <span className="text-sky-400">
                ({gameState.duel.sideB.score}) {gameState.duel.sideB.label}
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
              {(() => {
                const tot = Math.max(1, gameState.duel.sideA.score + gameState.duel.sideB.score);
                const pctA =
                  gameState.duel.sideA.score + gameState.duel.sideB.score === 0
                    ? 50
                    : Math.min(90, Math.max(10, (gameState.duel.sideA.score / tot) * 100));
                return (
                  <>
                    <div className="bg-rose-500 transition-all duration-300" style={{ width: `${pctA}%` }} />
                    <div className="flex-1 bg-sky-500 transition-all duration-300" />
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* Floating Golden / Event Notification Banners (Right-aligned like reference screenshots) */}
        <div className="mt-1 flex flex-col items-end gap-1.5">
          {banners.slice(0, 2).map((b) => {
            const bgClass =
              b.variant === 'galaxy' || b.variant === 'winner'
                ? 'from-amber-400 via-yellow-300 to-amber-500 text-slate-950 ring-2 ring-white'
                : b.variant === 'shield'
                  ? 'from-emerald-400 to-teal-500 text-slate-950 ring-1 ring-white/60'
                  : b.variant === 'role'
                    ? 'from-pink-500 to-rose-500 text-white ring-1 ring-pink-200/70'
                    : 'from-amber-400 to-orange-400 text-slate-950 ring-1 ring-amber-100/70';

            return (
              <div
                key={b.id}
                className={`max-w-[82%] rounded-xl bg-gradient-to-r px-3 py-1.5 shadow-xl ${bgClass}`}
              >
                <div className="text-[11px] font-black leading-tight">{b.title}</div>
                <div className="text-[9px] font-bold opacity-85">{b.subtitle}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* BOTTOM EVENT FEED + INSTRUCTIONS + GECENİN AĞASI */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-end justify-between gap-2">
          <div className="flex max-w-[70%] flex-col gap-1">
            {recentEvents.slice(0, 3).map((ev) => (
              <div
                key={ev.id}
                className="truncate rounded-lg bg-slate-950/75 px-2 py-0.5 text-[10px] text-white ring-1 ring-white/10 backdrop-blur-sm"
              >
                <span className="font-bold text-amber-300">@{ev.username}</span>{' '}
                <span className="text-slate-200">
                  {ev.type === 'chat'
                    ? ev.message
                    : ev.type === 'gift'
                      ? `${ev.giftName} x${ev.repeatCount ?? 1} (+${ev.diamonds}💎)`
                      : ev.type === 'like'
                        ? `beğendi ❤️`
                        : 'meydana katıldı!'}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-950/75 px-2 py-1 text-right text-[9px] font-semibold text-slate-300 ring-1 ring-white/10 backdrop-blur-sm">
            <div>🌹 Katılım: Min. 1 Gül</div>
            {gameState.mode === 'memleket' && <div>Plaka yaz: !34 !06</div>}
            {gameState.mode === 'kiz_oglan' && <div>Taraf yaz: kız / oğlan</div>}
          </div>
        </div>

        {agaPlayer && (
          <div className="flex items-center justify-between rounded-lg border border-amber-400/40 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-500/20 px-2.5 py-1 text-[10px] font-black text-amber-200 backdrop-blur-sm">
            <span>💎 GECENİN AĞASI: @{agaPlayer.username}</span>
            <span className="text-amber-300">{agaPlayer.diamonds.toLocaleString('tr-TR')} Elmas</span>
          </div>
        )}
      </div>
    </div>
  );
}
