import { PROVINCE_MAP, getRegionByPlate, parsePlateFromText } from '../../shared/provinces.js';
import type {
  ActiveDuel,
  ActiveEffectState,
  CityScore,
  ConnectionStatus,
  GameMode,
  GameStateSnapshot,
  GiftActionType,
  PlayerState,
  PersistentStats,
  RoleAssignments,
  RoundSummary,
  SceneTheme,
  SessionStats,
  SpecialRole,
  TeamSide,
  VisualEvent,
} from '../../shared/types.js';
import { getPresetGiftMeta, mapTikTokGift } from './giftMapper.js';
import { sanitizeComment } from './moderation.js';
export interface GameStatsStore {
  recordGift(username: string, diamonds: number, plate?: string, cityName?: string): void;
  recordRoundCompleted(): void;
  getStats(): PersistentStats;
}

const AVATAR_COLORS = [
  '#f43f5e',
  '#ec4899',
  '#a855f7',
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
];

const OUTFIT_COLORS = [
  '#881337',
  '#701a75',
  '#312e81',
  '#1e3a8a',
  '#134e4a',
  '#78350f',
  '#7f1d1d',
  '#4c1d95',
];

export interface IncomingGiftPayload {
  userId: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  level?: number;
  giftId: number | string;
  giftName: string;
  diamondCount: number;
  repeatCount: number;
  giftType: number;
  repeatEnd: boolean;
  groupId?: string;
  simulated?: boolean;
}

interface PendingStreak {
  payload: IncomingGiftPayload;
  timeout: ReturnType<typeof setTimeout>;
}

export class GameEngine {
  private mode: GameMode = 'memleket';
  private theme: SceneTheme = 'koy_meydani';
  private roundNumber = 1;
  private roundDurationSec = 300;
  private roundEndsAt = Date.now() + 300_000;
  private lastJoinedUsername: string | null = null;
  private lastRoundSummary: RoundSummary | null = null;

  private players = new Map<string, PlayerState>();
  private cityDiamonds = new Map<string, number>();
  private teamScores = { kiz: 0, oglan: 0 };
  private agaPlayerId: string | null = null;
  private cozkuMeter = 0;
  private cozkuFeverUntil = 0;
  private duel: ActiveDuel | null = null;
  private bannedUsernames = new Set<string>();
  private uniqueViewerIds = new Set<string>();
  private giftOverrides: Partial<Record<GiftActionType, string[]>> = {};
  private sessionStats: SessionStats = {
    totalDiamonds: 0,
    uniqueViewers: 0,
    totalChats: 0,
    totalLikes: 0,
    totalGifts: 0,
  };

  private roles: RoleAssignments = {
    halaybasi: null,
    sagdic: null,
    gelin: null,
    damat: null,
    davulcu: null,
    zurnaci: null,
  };

  private effects: ActiveEffectState = {
    speedBoostUntil: 0,
    mendilUntil: 0,
    mendilHolderId: null,
    shieldUntil: 0,
    weddingConvoyUntil: 0,
  };

  private connection: ConnectionStatus = {
    mode: 'idle',
    demoIntensity: 'medium',
    viewerCount: 0,
  };

  private activeStreaks = new Map<string, PendingStreak>();
  private completedStreaks = new Map<string, ReturnType<typeof setTimeout>>();
  private eventSeq = 0;

  constructor(
    private readonly onStateChange: (snapshot: GameStateSnapshot) => void,
    private readonly onVisualEvent: (event: VisualEvent) => void,
    private readonly persistence: GameStatsStore
  ) {}

  private nextEventId(): string {
    this.eventSeq += 1;
    return `evt_${Date.now()}_${this.eventSeq}`;
  }

  public getConnectionStatus(): ConnectionStatus {
    return { ...this.connection };
  }

  public updateConnectionStatus(patch: Partial<ConnectionStatus>): void {
    this.connection = { ...this.connection, ...patch };
    this.emitState();
  }

  public setMode(mode: GameMode): void {
    if (this.mode !== mode) this.duel = null;
    this.mode = mode;
    // Ensure players have valid assignments in the newly picked mode
    for (const player of this.players.values()) {
      if (mode === 'kiz_oglan' && !player.team) {
        player.team = Math.random() < 0.5 ? 'kiz' : 'oglan';
      }
      if (mode === 'memleket' && !player.plate) {
        const defaults = ['34', '06', '35', '27', '38', '61', '16', '01'];
        const plate = defaults[Math.floor(Math.random() * defaults.length)];
        player.plate = plate;
        player.cityName = PROVINCE_MAP[plate]?.name;
        player.region = getRegionByPlate(plate);
      }
    }
    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'announcement',
      username: 'Yayıncı',
      nickname: 'Yayıncı',
      ttsText:
        mode === 'tek_halay'
          ? 'Tek Halay modu başladı! Yorum yazan herkes halaya katılıyor.'
          : mode === 'kiz_oglan'
            ? 'Kız Evi Oğlan Evi kapışması başladı! Tarafını seç.'
            : 'Memleket Plaka modu başladı! Plakanı yaz şehrini zafere taşı.',
      banner: {
        id: this.nextEventId(),
        title:
          mode === 'tek_halay'
            ? 'TEK HALAY MODU'
            : mode === 'kiz_oglan'
              ? 'KIZ EVİ vs OĞLAN EVİ'
              : 'MEMLEKET PLAKA YARIŞI',
        subtitle:
          mode === 'tek_halay'
            ? 'Mendil kapmaca ve bireysel şov!'
            : mode === 'kiz_oglan'
              ? "Yoruma 'kız' veya 'oğlan' yaz!"
              : "Yoruma '!34' gibi plaka kodu yaz!",
        variant: 'role',
        createdAt: Date.now(),
      },
      timestamp: Date.now(),
    });
    this.emitState();
  }

  public setTheme(theme: SceneTheme): void {
    this.theme = theme;
    this.emitState();
  }

  public setGiftOverrides(action: GiftActionType, keywords: string[]): void {
    const cleaned = keywords.map((k) => k.trim()).filter(Boolean);
    if (cleaned.length > 0) {
      this.giftOverrides[action] = cleaned;
    } else {
      delete this.giftOverrides[action];
    }
    this.emitState();
  }

  public banUser(username: string): void {
    const clean = username.replace(/^@/, '').trim().toLowerCase();
    if (!clean) return;
    this.bannedUsernames.add(clean);
    for (const [id, p] of this.players.entries()) {
      if (p.username.toLowerCase() === clean) {
        this.players.delete(id);
      }
    }
    this.recalculateRoles();
    this.emitState();
  }

  public unbanUser(username: string): void {
    const clean = username.replace(/^@/, '').trim().toLowerCase();
    this.bannedUsernames.delete(clean);
    this.emitState();
  }

  private isBanned(username: string): boolean {
    return this.bannedUsernames.has(username.replace(/^@/, '').trim().toLowerCase());
  }

  public startDuel(): void {
    const now = Date.now();
    const sortedPlayers = [...this.players.values()].sort((a, b) => b.diamonds - a.diamonds);
    let sideA;
    let sideB;

    if (this.mode === 'memleket') {
      const cities = this.getCityScores();
      if (cities.length >= 2) {
        sideA = { id: cities[0].plate, label: `${cities[0].plate} ${cities[0].name}`, score: 0 };
        sideB = { id: cities[1].plate, label: `${cities[1].plate} ${cities[1].name}`, score: 0 };
      }
    } else if (this.mode === 'kiz_oglan') {
      sideA = { id: 'kiz', label: 'Kız Evi', score: 0 };
      sideB = { id: 'oglan', label: 'Oğlan Evi', score: 0 };
    } else if (sortedPlayers.length >= 2) {
      sideA = { id: sortedPlayers[0].id, label: `@${sortedPlayers[0].username}`, score: 0 };
      sideB = { id: sortedPlayers[1].id, label: `@${sortedPlayers[1].username}`, score: 0 };
    }

    if (!sideA || !sideB) {
      this.emitVisualEvent({
        id: this.nextEventId(),
        type: 'announcement',
        username: 'Yayıncı',
        nickname: 'Yayıncı',
        banner: {
          id: this.nextEventId(),
          title: 'Kapışma başlatılamadı',
          subtitle: 'İki oyuncu veya iki şehir gerekiyor.',
          variant: 'role',
          createdAt: now,
        },
        timestamp: now,
      });
      return;
    }

    this.duel = {
      id: `duel_${now}`,
      sideA,
      sideB,
      startedAt: now,
      endsAt: now + 30_000,
    };

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'announcement',
      username: 'Düello',
      nickname: 'Halay Kapışması',
      soundCue: 'davul',
      ttsText: `Halay kapışması başladı! ${sideA.label} ile ${sideB.label} otuz saniye karşı karşıya!`,
      banner: {
        id: this.nextEventId(),
        title: '1v1 HALAY KAPIŞMASI!',
        subtitle: `${sideA.label} vs ${sideB.label} (30 sn)`,
        variant: 'role',
        createdAt: now,
      },
      timestamp: now,
    });
    this.emitState();
  }

  public setRoundDuration(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const clamped = Math.max(30, Math.min(3600, Math.floor(seconds)));
    this.roundDurationSec = clamped;
    this.roundEndsAt = Date.now() + clamped * 1000;
    this.emitState();
  }

  public tick(): void {
    const now = Date.now();
    let changed = false;

    if (this.effects.mendilHolderId && this.effects.mendilUntil > 0 && now >= this.effects.mendilUntil) {
      this.effects.mendilUntil = 0;
      this.effects.mendilHolderId = null;
      this.recalculateRoles();
      changed = true;
    }

    if (this.effects.shieldUntil > 0 && now >= this.effects.shieldUntil) {
      this.effects.shieldUntil = 0;
      this.effects.shieldOwnerSide = undefined;
      this.effects.shieldOwnerName = undefined;
      changed = true;
    }

    if (this.effects.speedBoostUntil > 0 && now >= this.effects.speedBoostUntil) {
      this.effects.speedBoostUntil = 0;
      changed = true;
    }

    if (this.effects.weddingConvoyUntil > 0 && now >= this.effects.weddingConvoyUntil) {
      this.effects.weddingConvoyUntil = 0;
      this.effects.convoySponsorName = undefined;
      changed = true;
    }

    if (this.cozkuFeverUntil > 0 && now >= this.cozkuFeverUntil) {
      this.cozkuFeverUntil = 0;
      changed = true;
    }

    if (this.duel && !this.duel.winnerLabel && now >= this.duel.endsAt) {
      const winner =
        this.duel.sideA.score > this.duel.sideB.score
          ? this.duel.sideA.label
          : this.duel.sideB.score > this.duel.sideA.score
            ? this.duel.sideB.label
            : 'Berabere';
      this.duel.winnerLabel = winner;
      this.emitVisualEvent({
        id: this.nextEventId(),
        type: 'confetti',
        username: winner,
        nickname: winner,
        soundCue: 'winner',
        crowdReaction: 'celebrate',
        ttsText:
          winner === 'Berabere'
            ? 'Halay kapışması berabere bitti!'
            : `Halay kapışmasının galibi ${winner}!`,
        banner: {
          id: this.nextEventId(),
          title: winner === 'Berabere' ? 'KAPIŞMA BERABERE!' : `KAPIŞMA GALİBİ: ${winner}`,
          subtitle: `${this.duel.sideA.score} - ${this.duel.sideB.score} Elmas`,
          variant: 'winner',
          createdAt: now,
        },
        timestamp: now,
      });
      changed = true;
    } else if (this.duel?.winnerLabel && now >= this.duel.endsAt + 5000) {
      this.duel = null;
      changed = true;
    }

    for (const player of this.players.values()) {
      if (player.lastCommentAt && now - player.lastCommentAt >= 5500) {
        player.lastCommentAt = undefined;
        player.lastComment = undefined;
        changed = true;
      }
      if (player.auraUntil && now >= player.auraUntil) {
        player.auraUntil = undefined;
        changed = true;
      }
      if (player.activeStreak && now - player.activeStreak.updatedAt > 5000) {
        player.activeStreak = undefined;
        changed = true;
      }
    }

    if (now >= this.roundEndsAt) {
      this.finishRound();
      return;
    }

    if (changed) {
      this.emitState();
    }
  }

  public finishRound(): void {
    const now = Date.now();
    const sortedPlayers = [...this.players.values()].sort((a, b) => b.diamonds - a.diamonds);

    let winnerTitle = 'Halay Berabere!';
    let winnerSubtitle = 'Yeni tur başlıyor, herkes piste!';

    if (this.mode === 'memleket') {
      const [topCity, secondCity] = this.getCityScores();
      if (topCity && topCity.diamonds > 0 && topCity.diamonds === secondCity?.diamonds) {
        winnerTitle = 'Memleket Turu Berabere!';
        winnerSubtitle = 'Lider şehirler turu eşit puanla tamamladı.';
      } else if (topCity && topCity.diamonds > 0) {
        winnerTitle = `${topCity.plate} ${topCity.name} Şampiyon!`;
        winnerSubtitle = `${topCity.diamonds.toLocaleString('tr-TR')} elmas ile turun kazanan memleketi!`;
      } else {
        winnerTitle = 'Memleket Turu Tamamlandı!';
        winnerSubtitle = 'Yeni turda plakanı yaz, şehrini zirveye taşı!';
      }
    } else if (this.mode === 'kiz_oglan') {
      if (this.teamScores.kiz > this.teamScores.oglan) {
        winnerTitle = 'Kız Evi Kazandı!';
        winnerSubtitle = `${this.teamScores.kiz} - ${this.teamScores.oglan} elmas ile zafer Kız Evi'nin!`;
      } else if (this.teamScores.oglan > this.teamScores.kiz) {
        winnerTitle = 'Oğlan Evi Kazandı!';
        winnerSubtitle = `${this.teamScores.oglan} - ${this.teamScores.kiz} elmas ile zafer Oğlan Evi'nin!`;
      } else {
        winnerTitle = 'Kız Evi ve Oğlan Evi Berabere!';
        winnerSubtitle = 'Düğün coşkusu yeni turla devam ediyor!';
      }
    } else {
      const star = sortedPlayers[0];
      if (star && star.diamonds > 0) {
        winnerTitle = `Turun Yıldızı @${star.username}!`;
        winnerSubtitle = `${star.diamonds.toLocaleString('tr-TR')} elmas ile Halaybaşı tacını taktı!`;
      }
    }

    this.lastRoundSummary = {
      roundNumber: this.roundNumber,
      mode: this.mode,
      winnerTitle,
      winnerSubtitle,
      topPlayers: sortedPlayers.slice(0, 3).map((p) => ({
        username: p.username,
        diamonds: p.diamonds,
      })),
      endedAt: now,
    };

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'fireworks',
      username: sortedPlayers[0]?.username ?? 'Memleket',
      nickname: sortedPlayers[0]?.nickname ?? 'Memleket',
      soundCue: 'winner',
      crowdReaction: 'celebrate',
      ttsText: `${winnerTitle} ${winnerSubtitle}`,
      banner: {
        id: this.nextEventId(),
        title: winnerTitle,
        subtitle: winnerSubtitle,
        variant: 'winner',
        createdAt: now,
      },
      timestamp: now,
    });

    if (this.connection.mode === 'live') this.persistence.recordRoundCompleted();

    // Reset round-specific scores & 6 dynamic roles for the new round
    this.roundNumber += 1;
    this.roundEndsAt = now + this.roundDurationSec * 1000;
    this.teamScores = { kiz: 0, oglan: 0 };
    this.cityDiamonds.clear();
    this.agaPlayerId = null;
    this.effects = {
      speedBoostUntil: 0,
      mendilUntil: 0,
      mendilHolderId: null,
      shieldUntil: 0,
      weddingConvoyUntil: 0,
    };
    this.roles = {
      halaybasi: null,
      sagdic: null,
      gelin: null,
      damat: null,
      davulcu: null,
      zurnaci: null,
    };

    for (const player of this.players.values()) {
      player.diamonds = 0;
      player.roseCount = 0;
      player.fingerHeartCount = 0;
      player.perfumeCount = 0;
      player.donutCount = 0;
      player.roles = [];
    }

    this.emitState();
  }

  public resetSession(): void {
    for (const streak of this.activeStreaks.values()) clearTimeout(streak.timeout);
    this.activeStreaks.clear();
    for (const timer of this.completedStreaks.values()) clearTimeout(timer);
    this.completedStreaks.clear();
    this.players.clear();
    this.uniqueViewerIds.clear();
    this.cityDiamonds.clear();
    this.teamScores = { kiz: 0, oglan: 0 };
    this.sessionStats = { totalDiamonds: 0, uniqueViewers: 0, totalChats: 0, totalLikes: 0, totalGifts: 0 };
    this.lastJoinedUsername = null;
    this.lastRoundSummary = null;
    this.roundNumber = 1;
    this.roundEndsAt = Date.now() + this.roundDurationSec * 1000;
    this.duel = null;
    this.cozkuMeter = 0;
    this.cozkuFeverUntil = 0;
    this.effects = { speedBoostUntil: 0, mendilUntil: 0, mendilHolderId: null, shieldUntil: 0, weddingConvoyUntil: 0 };
    this.roles = { halaybasi: null, sagdic: null, gelin: null, damat: null, davulcu: null, zurnaci: null };
    this.agaPlayerId = null;
    this.emitState();
  }

  private ensurePlayer(
    userId: string,
    username: string,
    nickname: string,
    level = 1,
    avatarUrl?: string
  ): { player: PlayerState; isNew: boolean } {
    const cleanUsername = (username || nickname || userId).replace(/^@/, '');
    const key = userId || cleanUsername.toLowerCase();
    const existing = this.players.get(key);
    const now = Date.now();
    this.uniqueViewerIds.add(key);
    this.sessionStats.uniqueViewers = this.uniqueViewerIds.size;

    if (existing) {
      existing.lastActiveAt = now;
      if (level > existing.level) existing.level = level;
      if (avatarUrl && !existing.avatarUrl) existing.avatarUrl = avatarUrl;
      return { player: existing, isNew: false };
    }

    // Cap active dancers to 45 to keep 3D framerate ultra smooth (evict oldest non-role, non-aga player)
    if (this.players.size >= 45) {
      let oldestId: string | null = null;
      let oldestTime = Infinity;
      for (const [id, p] of this.players.entries()) {
        if (p.roles.length === 0 && id !== this.agaPlayerId && p.lastActiveAt < oldestTime) {
          oldestTime = p.lastActiveAt;
          oldestId = id;
        }
      }
      if (oldestId) {
        this.players.delete(oldestId);
      }
    }

    const hash = [...key].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const defaultPlates = ['34', '06', '35', '27', '38', '61', '16', '01', '46', '52', '26'];
    const fallbackPlate = defaultPlates[hash % defaultPlates.length];

    const player: PlayerState = {
      id: key,
      username: cleanUsername,
      nickname: nickname || cleanUsername,
      level: Math.max(1, level),
      avatarUrl,
      avatarColor: AVATAR_COLORS[hash % AVATAR_COLORS.length],
      outfitColor: OUTFIT_COLORS[(hash >> 1) % OUTFIT_COLORS.length],
      team: this.mode === 'kiz_oglan' ? (hash % 2 === 0 ? 'kiz' : 'oglan') : undefined,
      plate: this.mode === 'memleket' ? fallbackPlate : undefined,
      cityName: this.mode === 'memleket' ? PROVINCE_MAP[fallbackPlate]?.name : undefined,
      region: getRegionByPlate(this.mode === 'memleket' ? fallbackPlate : undefined),
      diamonds: 0,
      roseCount: 0,
      fingerHeartCount: 0,
      perfumeCount: 0,
      donutCount: 0,
      joinedAt: now,
      lastActiveAt: now,
      roles: [],
    };

    this.players.set(key, player);
    this.lastJoinedUsername = cleanUsername;

    return { player, isNew: true };
  }

  public handleMemberJoin(userId: string, username: string, nickname: string, level = 1, avatarUrl?: string): void {
    if (this.isBanned(username)) return;
    const { player, isNew } = this.ensurePlayer(userId, username, nickname, level, avatarUrl);
    const now = Date.now();
    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'member',
      username: player.username,
      nickname: player.nickname,
      soundCue: isNew ? 'join' : undefined,
      banner: isNew
        ? {
            id: this.nextEventId(),
            title: `Hoş geldin @${player.username}!`,
            subtitle: 'Düğün meydanına katıldı',
            variant: 'welcome',
            createdAt: now,
          }
        : undefined,
      timestamp: now,
    });
    this.emitState();
  }

  public handleChat(userId: string, username: string, nickname: string, comment: string, level = 1, avatarUrl?: string): void {
    if (this.isBanned(username)) return;
    const { player, isNew } = this.ensurePlayer(userId, username, nickname, level, avatarUrl);
    const now = Date.now();
    const { text: sanitized } = sanitizeComment(comment || '');
    const trimmed = sanitized.trim();
    const lower = trimmed.toLowerCase();

    this.sessionStats.totalChats += 1;
    player.lastComment = trimmed.slice(0, 64);
    player.lastCommentAt = now;

    // Parse team keywords: kız / oglan
    if (/\b(kız|kiz|kız evi|kiz evi|gelin tarafı)\b/i.test(lower)) {
      player.team = 'kiz';
    } else if (/\b(oğlan|oglan|oğlan evi|oglan evi|damat tarafı)\b/i.test(lower)) {
      player.team = 'oglan';
    } else if (!player.team && this.mode === 'kiz_oglan') {
      player.team = Math.random() < 0.5 ? 'kiz' : 'oglan';
    }

    // Parse plate code: !34, !06, etc.
    const parsedProvince = parsePlateFromText(trimmed);
    if (parsedProvince) {
      player.plate = parsedProvince.plate;
      player.cityName = parsedProvince.name;
      player.region = getRegionByPlate(parsedProvince.plate);
    }

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'chat',
      username: player.username,
      nickname: player.nickname,
      message: player.lastComment,
      soundCue: isNew ? 'join' : undefined,
      banner: isNew
        ? {
            id: this.nextEventId(),
            title: `Hoş geldin @${player.username}!`,
            subtitle: parsedProvince
              ? `${parsedProvince.plate} ${parsedProvince.name} halayına katıldı!`
              : 'Halaya katıldı!',
            variant: 'welcome',
            createdAt: now,
          }
        : undefined,
      timestamp: now,
    });

    this.emitState();
  }

  public handleLike(userId: string, username: string, nickname: string, likeCount = 1, avatarUrl?: string): void {
    if (this.isBanned(username)) return;
    const { player } = this.ensurePlayer(userId, username, nickname, 1, avatarUrl);
    const now = Date.now();
    likeCount = Number.isFinite(likeCount) ? Math.max(1, Math.floor(likeCount)) : 1;
    this.sessionStats.totalLikes += likeCount;

    // Coşku (Tap-Tap) Bar: reaches 100 -> 12s Fever Mode
    let cozkuTriggered = false;
    if (now > this.cozkuFeverUntil) {
      this.cozkuMeter = Math.min(100, this.cozkuMeter + Math.max(1, Math.min(10, likeCount)) * 2);
      if (this.cozkuMeter >= 100) {
        this.cozkuMeter = 0;
        this.cozkuFeverUntil = now + 12_000;
        this.effects.speedBoostUntil = Math.max(this.effects.speedBoostUntil, now + 12_000);
        cozkuTriggered = true;
      }
    }

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'like',
      username: player.username,
      nickname: player.nickname,
      repeatCount: likeCount,
      cozkuTriggered,
      crowdReaction: cozkuTriggered ? 'boost' : undefined,
      soundCue: cozkuTriggered ? 'davul' : undefined,
      ttsText: cozkuTriggered ? 'Coşku barı doldu! Meydan alev alev, halay hızlandı!' : undefined,
      banner: cozkuTriggered
        ? {
            id: this.nextEventId(),
            title: 'COŞKU ATEŞİ %100!',
            subtitle: 'Beğenilerle meydan coştu — 12 sn süper hız!',
            variant: 'role',
            createdAt: now,
          }
        : undefined,
      timestamp: now,
    });
    this.emitState();
  }

  public handleSocial(type: 'follow' | 'share', userId: string, username: string, nickname: string, avatarUrl?: string): void {
    if (this.isBanned(username)) return;
    const { player } = this.ensurePlayer(userId, username, nickname, 1, avatarUrl);
    const now = Date.now();
    player.auraUntil = now + 15_000;
    this.emitVisualEvent({
      id: this.nextEventId(),
      type,
      username: player.username,
      nickname: player.nickname,
      soundCue: 'join',
      banner: {
        id: this.nextEventId(),
        title: type === 'follow' ? `Takip için teşekkürler @${player.username}!` : `Paylaşım desteği @${player.username}!`,
        subtitle: type === 'follow' ? '15 sn Altın Aura kazandı!' : 'Yayını paylaştı — 15 sn Parlak Aura!',
        variant: 'welcome',
        createdAt: now,
      },
      timestamp: now,
    });
    this.emitState();
  }

  public handleIncomingGift(payload: IncomingGiftPayload): void {
    if (this.isBanned(payload.username)) return;
    const streakKey = `${payload.userId}:${payload.giftId}:${payload.groupId || 'default'}`;

    // Non-streak gifts (giftType !== 1) process immediately
    if (payload.giftType !== 1) {
      this.commitGift(payload);
      return;
    }

    // Prevent duplicate completion if TikTok repeats repeatEnd
    const completed = this.completedStreaks.get(streakKey);
    if (completed) {
      if (payload.groupId || payload.repeatEnd) return;
      clearTimeout(completed);
      this.completedStreaks.delete(streakKey);
    }

    const existing = this.activeStreaks.get(streakKey);
    if (existing) {
      clearTimeout(existing.timeout);
    }

    if (payload.repeatEnd) {
      this.activeStreaks.delete(streakKey);
      if (payload.groupId) {
        this.rememberCompletedStreak(streakKey);
      }
      this.commitGift(payload);
      return;
    }

    // Intermediate streak tick (repeatEnd === false): show visual combo feedback without double-counting diamonds
    const mapped = mapTikTokGift(payload.giftName, payload.diamondCount, this.giftOverrides);
    const { player } = this.ensurePlayer(payload.userId, payload.username, payload.nickname, payload.level, payload.avatarUrl);
    player.activeStreak = {
      giftName: mapped.displayName,
      repeatCount: Math.max(1, payload.repeatCount),
      updatedAt: Date.now(),
    };

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'gift',
      username: player.username,
      nickname: player.nickname,
      giftAction: mapped.action,
      giftName: mapped.displayName,
      diamonds: Math.max(1, payload.diamondCount) * Math.max(1, payload.repeatCount),
      repeatCount: payload.repeatCount,
      isStreakProgress: true,
      timestamp: Date.now(),
    });

    const timeout = setTimeout(() => {
      const pending = this.activeStreaks.get(streakKey);
      if (pending) {
        this.activeStreaks.delete(streakKey);
        this.rememberCompletedStreak(streakKey);
        if (!this.isBanned(pending.payload.username)) this.commitGift(pending.payload);
      }
    }, 4500);

    this.activeStreaks.set(streakKey, { payload, timeout });
  }

  private rememberCompletedStreak(key: string): void {
    this.completedStreaks.set(key, setTimeout(() => this.completedStreaks.delete(key), 30_000));
  }

  public triggerTestGift(action: GiftActionType, username = 'TestIzleyici', repeatCount = 1): void {
    const meta = getPresetGiftMeta(action);
    this.commitGift({
      userId: `test_${username.toLowerCase()}`,
      username,
      nickname: username,
      level: 18,
      giftId: action,
      giftName: meta.displayName,
      diamondCount: meta.defaultDiamonds,
      repeatCount,
      giftType: 0,
      repeatEnd: true,
      simulated: true,
    });
  }

  private commitGift(payload: IncomingGiftPayload): void {
    const now = Date.now();
    const { player } = this.ensurePlayer(payload.userId, payload.username, payload.nickname, payload.level, payload.avatarUrl);
    player.activeStreak = undefined;
    const mapped = mapTikTokGift(payload.giftName, payload.diamondCount, this.giftOverrides);
    const unitDiamonds = Number.isFinite(payload.diamondCount) && payload.diamondCount > 0
      ? payload.diamondCount : mapped.defaultDiamonds;
    const repeat = Number.isFinite(payload.repeatCount) ? Math.max(1, Math.floor(payload.repeatCount)) : 1;
    const totalDiamonds = unitDiamonds * repeat;

    player.diamonds += totalDiamonds;
    this.sessionStats.totalDiamonds += totalDiamonds;
    this.sessionStats.totalGifts += 1;

    // Assign default team/city if missing so gift points land cleanly in active mode
    if (this.mode === 'kiz_oglan' && !player.team) {
      player.team = Math.random() < 0.5 ? 'kiz' : 'oglan';
    }
    if (this.mode === 'memleket' && !player.plate) {
      const fallback = ['34', '06', '35', '27', '38'][Math.floor(Math.random() * 5)];
      player.plate = fallback;
      player.cityName = PROVINCE_MAP[fallback]?.name;
      player.region = getRegionByPlate(fallback);
    }

    if (!payload.simulated) this.persistence.recordGift(player.username, totalDiamonds, player.plate, player.cityName);

    // Update active 1v1 duel if applicable
    if (this.duel && !this.duel.winnerLabel && now < this.duel.endsAt) {
      if (this.mode === 'memleket' && player.plate) {
        if (player.plate === this.duel.sideA.id) this.duel.sideA.score += totalDiamonds;
        else if (player.plate === this.duel.sideB.id) this.duel.sideB.score += totalDiamonds;
      } else if (this.mode === 'kiz_oglan' && player.team) {
        if (player.team === 'kiz') this.duel.sideA.score += totalDiamonds;
        else this.duel.sideB.score += totalDiamonds;
      } else {
        if (player.id === this.duel.sideA.id) this.duel.sideA.score += totalDiamonds;
        else if (player.id === this.duel.sideB.id) this.duel.sideB.score += totalDiamonds;
      }
    }

    // Break active shield BEFORE scoring if gift is Sunglasses (Kapıyı Aç)
    let brokeShield = false;
    if (mapped.action === 'sunglasses' && this.effects.shieldUntil > now) {
      this.effects.shieldUntil = 0;
      this.effects.shieldOwnerSide = undefined;
      this.effects.shieldOwnerName = undefined;
      brokeShield = true;
    }

    // Score attribution rules:
    // Team & city points ONLY come from gift diamond values.
    if (this.mode === 'kiz_oglan' && player.team) {
      const shieldActive = this.effects.shieldUntil > now && this.effects.shieldOwnerSide;
      const blockedByOpponentShield =
        shieldActive &&
        (this.effects.shieldOwnerSide === 'kiz' || this.effects.shieldOwnerSide === 'oglan') &&
        player.team !== this.effects.shieldOwnerSide;

      if (!blockedByOpponentShield) {
        this.teamScores[player.team] += totalDiamonds;
      }
    }

    if (this.mode === 'memleket' && player.plate) {
      const prevCityScore = this.cityDiamonds.get(player.plate) ?? 0;
      const newCityScore = prevCityScore + totalDiamonds;
      const prevLeader = this.getCityScores()[0]?.plate;
      this.cityDiamonds.set(player.plate, newCityScore);
      const newLeader = this.getCityScores()[0]?.plate;

      if (newLeader && newLeader !== prevLeader && player.cityName) {
        this.emitVisualEvent({
          id: this.nextEventId(),
          type: 'announcement',
          username: player.username,
          nickname: player.nickname,
          ttsText: `${player.cityName} atağa kalktı ve liderliği aldı!`,
          timestamp: now,
        });
      }
    }

    let soundCue: VisualEvent['soundCue'];
    let bannerTitle = `${mapped.displayName.toUpperCase()} - @${player.username}`;
    let bannerSubtitle = `+${totalDiamonds.toLocaleString('tr-TR')} Elmas`;
    let bannerVariant: 'gift' | 'role' | 'shield' | 'galaxy' = 'gift';
    let ttsText: string | undefined;
    let crowdReaction: VisualEvent['crowdReaction'];
    let roleOverride: Partial<RoleAssignments> = {};

    switch (mapped.action) {
      case 'rose': {
        player.roseCount += repeat;
        soundCue = 'zurna';
        const currentZurnaci = this.roles.zurnaci ? this.players.get(this.roles.zurnaci) : null;
        if (!currentZurnaci || player.roseCount >= currentZurnaci.roseCount) {
          roleOverride.zurnaci = player.id;
          bannerTitle = `YENİ ZURNACI - @${player.username}!`;
          bannerSubtitle = 'Kürsüde zurna çalıyor!';
          bannerVariant = 'role';
        }
        break;
      }
      case 'finger_heart': {
        player.fingerHeartCount += repeat;
        this.effects.speedBoostUntil = Math.max(this.effects.speedBoostUntil, now + 5000);
        soundCue = 'davul';
        crowdReaction = 'boost';
        const currentDavulcu = this.roles.davulcu ? this.players.get(this.roles.davulcu) : null;
        if (!currentDavulcu || player.fingerHeartCount >= currentDavulcu.fingerHeartCount) {
          roleOverride.davulcu = player.id;
        }
        bannerTitle = `DAVUL RİTMİ - @${player.username}!`;
        bannerSubtitle = 'Halay 5 saniye hızlandı!';
        bannerVariant = 'role';
        break;
      }
      case 'perfume': {
        player.perfumeCount += repeat;
        const currentGelin = this.roles.gelin ? this.players.get(this.roles.gelin) : null;
        if (!currentGelin || player.perfumeCount >= currentGelin.perfumeCount) {
          roleOverride.gelin = player.id;
          if (currentGelin?.id !== player.id) {
            crowdReaction = 'applause';
            soundCue = 'applause';
          }
          bannerTitle = `GELİN HANIM - @${player.username}!`;
          bannerSubtitle = 'Gelinlik ve duvağıyla kürsüde!';
          bannerVariant = 'role';
          ttsText = `Yeni gelinimiz ${player.username} kürsüye çıktı!`;
        }
        break;
      }
      case 'donut': {
        player.donutCount += repeat;
        const currentDamat = this.roles.damat ? this.players.get(this.roles.damat) : null;
        if (!currentDamat || player.donutCount >= currentDamat.donutCount) {
          roleOverride.damat = player.id;
          if (currentDamat?.id !== player.id) {
            crowdReaction = 'applause';
            soundCue = 'applause';
          }
          bannerTitle = `DAMAT BEY - @${player.username}!`;
          bannerSubtitle = 'Smokiniyle Gelin yanında!';
          bannerVariant = 'role';
          ttsText = `Damat bey ${player.username} sahnede!`;
        }
        break;
      }
      case 'cap_mustache': {
        const mendilShielded =
          this.effects.shieldUntil > now &&
          this.effects.shieldOwnerSide === 'halaybasi' &&
          this.effects.mendilHolderId &&
          this.effects.mendilHolderId !== player.id;

        if (mendilShielded) {
          bannerTitle = 'MENDİL KORUMALI!';
          bannerSubtitle = 'Kapı Tut kalkanı aktif — mendil çalınamadı!';
          bannerVariant = 'shield';
          soundCue = 'shield';
          crowdReaction = 'shield';
        } else {
          this.effects.mendilHolderId = player.id;
          this.effects.mendilUntil = now + 60_000;
          roleOverride.halaybasi = player.id;
          soundCue = 'mendil';
          crowdReaction = 'mendil';
          bannerTitle = `MENDİL EL DEĞİŞTİRDİ!`;
          bannerSubtitle = `@${player.username} 60 sn Halaybaşı!`;
          bannerVariant = 'role';
          ttsText = `Mendil el değiştirdi! ${player.username} altmış saniye halaybaşı oldu!`;
        }
        break;
      }
      case 'hand_hearts': {
        soundCue = 'shield';
        crowdReaction = 'shield';
        if (this.mode === 'kiz_oglan') {
          const side: TeamSide = player.team ?? 'kiz';
          this.effects.shieldOwnerSide = side;
          this.effects.shieldOwnerName = player.username;
          this.effects.shieldUntil = now + 20_000;
          const teamLabel = side === 'kiz' ? 'Kız Evi' : 'Oğlan Evi';
          const oppLabel = side === 'kiz' ? 'Oğlan Evi' : 'Kız Evi';
          bannerTitle = `KAPI TUTULDU (${teamLabel})!`;
          bannerSubtitle = `${oppLabel} 20 saniye puan alamaz!`;
          bannerVariant = 'shield';
          ttsText = `${teamLabel} kapıyı tuttu! ${oppLabel} yirmi saniye puan alamaz!`;
        } else {
          this.effects.shieldOwnerSide = 'halaybasi';
          this.effects.shieldOwnerName = player.username;
          this.effects.shieldUntil = now + 30_000;
          bannerTitle = 'MENDİL KALKANI AKTİF!';
          bannerSubtitle = 'Halaybaşı mendili 30 saniye koruma altında!';
          bannerVariant = 'shield';
          ttsText = 'Kapı tutuldu! Halaybaşı mendili otuz saniye boyunca korunuyor!';
        }
        break;
      }
      case 'sunglasses': {
        if (!brokeShield) soundCue = 'confetti';
        if (brokeShield) {
          crowdReaction = 'shatter';
          bannerTitle = `KAPI AÇILDI - @${player.username}!`;
          bannerSubtitle = 'Kapı Tut koruması kırıldı!';
          bannerVariant = 'shield';
          ttsText = `${player.username} güneş gözlüğüyle kapıyı açtı! Kalkan kırıldı!`;
          this.emitVisualEvent({
            id: this.nextEventId(),
            type: 'shield_break',
            soundCue: 'shatter',
            username: player.username,
            nickname: player.nickname,
            timestamp: now,
          });
        } else {
          bannerTitle = `GÜNEŞ GÖZLÜĞÜ - @${player.username}`;
          bannerSubtitle = `+${totalDiamonds} Elmas ile meydanı aydınlattı!`;
        }
        break;
      }
      case 'galaxy': {
        this.effects.weddingConvoyUntil = now + 15_000;
        this.effects.convoySponsorName = player.username;
        this.effects.mendilHolderId = player.id;
        this.effects.mendilUntil = Math.max(this.effects.mendilUntil, now + 60_000);
        roleOverride.halaybasi = player.id;
        soundCue = 'galaxy';
        crowdReaction = 'celebrate';
        bannerTitle = `DÜĞÜN ALAYI! - @${player.username}`;
        bannerSubtitle = `${mapped.displayName} (+${totalDiamonds.toLocaleString('tr-TR')} Elmas) ile şeref kürsüsünde!`;
        bannerVariant = 'galaxy';
        ttsText = `Muhteşem! ${player.username} düğün alayı başlattı! Gelin arabası ve havai fişekler sahnede!`;
        break;
      }
      default: {
        soundCue = 'confetti';
        crowdReaction = 'celebrate';
        bannerTitle = `ÇİÇEK YAĞMURU - @${player.username}`;
        bannerSubtitle = `${mapped.displayName} (+${totalDiamonds} Elmas)`;
        break;
      }
    }

    this.recalculateRoles(roleOverride);

    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'gift',
      username: player.username,
      nickname: player.nickname,
      giftAction: mapped.action,
      giftName: mapped.displayName,
      diamonds: totalDiamonds,
      repeatCount: repeat,
      isStreakProgress: false,
      crowdReaction,
      soundCue,
      ttsText,
      banner: {
        id: this.nextEventId(),
        title: bannerTitle,
        subtitle: bannerSubtitle,
        variant: bannerVariant,
        createdAt: now,
      },
      timestamp: now,
    });

    this.emitState();
  }

  public triggerStreamerConfetti(): void {
    const now = Date.now();
    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'confetti',
      username: 'Yayıncı',
      nickname: 'Yayıncı',
      soundCue: 'confetti',
      crowdReaction: 'celebrate',
      banner: {
        id: this.nextEventId(),
        title: 'TAKILAR VE KONFETİ YAĞIYOR!',
        subtitle: 'Yayıncı meydanı coşturdu!',
        variant: 'gift',
        createdAt: now,
      },
      timestamp: now,
    });
  }

  public triggerStreamerGreet(username?: string, customText?: string): void {
    const target = username || this.lastJoinedUsername || 'Misafirler';
    const clean = target.replace(/^@/, '');
    const now = Date.now();
    const text = customText || `Hoş geldin @${clean}! Sefalar getirdin, halaya buyur!`;
    this.emitVisualEvent({
      id: this.nextEventId(),
      type: 'announcement',
      username: clean,
      nickname: clean,
      soundCue: 'join',
      ttsText: text.replace(/@/g, ''),
      banner: {
        id: this.nextEventId(),
        title: `Hoş geldin @${clean}!`,
        subtitle: 'Yayıncı selam gönderdi',
        variant: 'welcome',
        createdAt: now,
      },
      timestamp: now,
    });
  }

  private recalculateRoles(override: Partial<RoleAssignments> = {}): void {
    const now = Date.now();
    const list = [...this.players.values()];
    const byDiamonds = [...list].sort((a, b) => b.diamonds - a.diamonds);

    let halaybasi: string | null = override.halaybasi ?? null;
    if (!halaybasi) {
      if (this.effects.mendilHolderId && this.effects.mendilUntil > now && this.players.has(this.effects.mendilHolderId)) {
        halaybasi = this.effects.mendilHolderId;
      } else if (byDiamonds[0] && byDiamonds[0].diamonds > 0) {
        halaybasi = byDiamonds[0].id;
      }
    }

    const sagdicCandidate = byDiamonds.find((p) => p.id !== halaybasi && p.diamonds > 0);
    const sagdic = sagdicCandidate ? sagdicCandidate.id : null;

    const topPerfume = [...list].sort((a, b) => b.perfumeCount - a.perfumeCount)[0];
    const gelin =
      override.gelin ??
      (topPerfume && topPerfume.perfumeCount > 0 ? topPerfume.id : this.roles.gelin && this.players.has(this.roles.gelin) ? this.roles.gelin : null);

    const topDonut = [...list].sort((a, b) => b.donutCount - a.donutCount)[0];
    const damat =
      override.damat ??
      (topDonut && topDonut.donutCount > 0 ? topDonut.id : this.roles.damat && this.players.has(this.roles.damat) ? this.roles.damat : null);

    const topHeart = [...list].sort((a, b) => b.fingerHeartCount - a.fingerHeartCount)[0];
    const davulcu =
      override.davulcu ??
      (topHeart && topHeart.fingerHeartCount > 0 ? topHeart.id : this.roles.davulcu && this.players.has(this.roles.davulcu) ? this.roles.davulcu : null);

    const topRose = [...list].sort((a, b) => b.roseCount - a.roseCount)[0];
    const zurnaci =
      override.zurnaci ??
      (topRose && topRose.roseCount > 0 ? topRose.id : this.roles.zurnaci && this.players.has(this.roles.zurnaci) ? this.roles.zurnaci : null);

    this.roles = {
      halaybasi,
      sagdic,
      gelin,
      damat,
      davulcu,
      zurnaci,
    };

    // Düğün Ağası: highest diamond donor in the current round (min 50 diamonds)
    this.agaPlayerId = byDiamonds[0] && byDiamonds[0].diamonds >= 50 ? byDiamonds[0].id : null;

    // Sync each player's role badge array
    for (const player of list) {
      const assigned: SpecialRole[] = [];
      if (this.roles.halaybasi === player.id) assigned.push('halaybasi');
      if (this.roles.sagdic === player.id) assigned.push('sagdic');
      if (this.roles.gelin === player.id) assigned.push('gelin');
      if (this.roles.damat === player.id) assigned.push('damat');
      if (this.roles.davulcu === player.id) assigned.push('davulcu');
      if (this.roles.zurnaci === player.id) assigned.push('zurnaci');
      player.roles = assigned;
    }
  }

  private getCityScores(): CityScore[] {
    const memberCounts = new Map<string, number>();
    for (const player of this.players.values()) {
      if (player.plate) {
        memberCounts.set(player.plate, (memberCounts.get(player.plate) ?? 0) + 1);
      }
    }

    const allPlates = new Set<string>([...this.cityDiamonds.keys(), ...memberCounts.keys()]);
    const scores: CityScore[] = [];

    for (const plate of allPlates) {
      const info = PROVINCE_MAP[plate];
      if (!info) continue;
      scores.push({
        plate,
        name: info.name,
        color: info.color,
        diamonds: this.cityDiamonds.get(plate) ?? 0,
        memberCount: memberCounts.get(plate) ?? 0,
      });
    }

    return scores.sort((a, b) => b.diamonds - a.diamonds || b.memberCount - a.memberCount);
  }

  public getSnapshot(): GameStateSnapshot {
    return {
      mode: this.mode,
      theme: this.theme,
      roundNumber: this.roundNumber,
      roundDurationSec: this.roundDurationSec,
      roundEndsAt: this.roundEndsAt,
      serverTime: Date.now(),
      lastJoinedUsername: this.lastJoinedUsername,
      players: [...this.players.values()],
      roles: { ...this.roles },
      agaPlayerId: this.agaPlayerId,
      teamScores: { ...this.teamScores },
      cityScores: this.getCityScores(),
      effects: { ...this.effects },
      cozkuMeter: this.cozkuMeter,
      cozkuFeverUntil: this.cozkuFeverUntil,
      duel: this.duel ? { ...this.duel, sideA: { ...this.duel.sideA }, sideB: { ...this.duel.sideB } } : null,
      sessionStats: { ...this.sessionStats },
      persistentStats: this.persistence.getStats(),
      bannedUsernames: [...this.bannedUsernames],
      giftOverrides: { ...this.giftOverrides },
      connection: { ...this.connection },
      lastRoundSummary: this.lastRoundSummary,
    };
  }

  private emitState(): void {
    this.onStateChange(this.getSnapshot());
  }

  private emitVisualEvent(event: VisualEvent): void {
    this.onVisualEvent(event);
  }
}
