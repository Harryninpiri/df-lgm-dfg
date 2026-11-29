export type GameMode = 'tek_halay' | 'kiz_oglan' | 'memleket';

export type SceneTheme = 'koy_meydani' | 'kir_dugunu' | 'bogaz_yalisi' | 'yayla_kisi';

export type TurkeyRegion =
  | 'karadeniz'
  | 'ege'
  | 'dogu'
  | 'guneydogu'
  | 'ic_anadolu'
  | 'akdeniz'
  | 'marmara';

export type MusicTrack = 'halay' | 'ankara' | 'horon' | 'delilo';

export type PlayerGender = 'female' | 'male';

export type DemoIntensity = 'low' | 'medium' | 'chaos';

export type GraphicsQuality = 'mobile' | 'pc_pro';

export type TeamSide = 'kiz' | 'oglan';

export type SpecialRole =
  | 'halaybasi'
  | 'sagdic'
  | 'gelin'
  | 'damat'
  | 'davulcu'
  | 'zurnaci';

export type GiftActionType =
  | 'rose'
  | 'finger_heart'
  | 'perfume'
  | 'donut'
  | 'cap_mustache'
  | 'hand_hearts'
  | 'sunglasses'
  | 'galaxy'
  | 'other';

export interface PlayerState {
  id: string;
  username: string;
  nickname: string;
  level: number;
  avatarUrl?: string;
  avatarColor: string;
  outfitColor: string;
  team?: TeamSide;
  plate?: string; // "01".."81"
  cityName?: string;
  region?: TurkeyRegion;
  diamonds: number;
  roseCount: number;
  fingerHeartCount: number;
  perfumeCount: number;
  donutCount: number;
  lastComment?: string;
  lastCommentAt?: number;
  joinedAt: number;
  lastActiveAt: number;
  expiresAt?: number;
  stayDurationMs?: number;
  gender?: PlayerGender;
  partnerUsername?: string;
  partnerUntil?: number;
  auraUntil?: number;
  activeStreak?: {
    giftName: string;
    repeatCount: number;
    updatedAt: number;
  };
  roles: SpecialRole[];
}

export interface ActiveDuel {
  id: string;
  sideA: { id: string; label: string; score: number };
  sideB: { id: string; label: string; score: number };
  startedAt: number;
  endsAt: number;
  winnerLabel?: string;
}

export interface SessionStats {
  totalDiamonds: number;
  uniqueViewers: number;
  totalChats: number;
  totalLikes: number;
  totalGifts: number;
}

export interface PersistentStats {
  allTimeDiamonds: number;
  totalRounds: number;
  topDonors: Array<{ username: string; diamonds: number }>;
  topCities: Array<{ plate: string; name: string; diamonds: number }>;
}

export interface CityScore {
  plate: string;
  name: string;
  color: string;
  diamonds: number;
  memberCount: number;
}

export interface BannerAlert {
  id: string;
  title: string;
  subtitle: string;
  variant: 'welcome' | 'gift' | 'role' | 'shield' | 'galaxy' | 'winner';
  createdAt: number;
}

export interface ActiveEffectState {
  /**Timestamp ms until halay speed boost ends*/
  speedBoostUntil: number;
  /**Timestamp ms until current mendil capture lock ends*/
  mendilUntil: number;
  mendilHolderId: string | null;
  /**Timestamp ms until Kapı Tut shield ends*/
  shieldUntil: number;
  /**Which team or player holds the shield*/
  shieldOwnerSide?: TeamSide | 'halaybasi';
  shieldOwnerName?: string;
  /**Timestamp ms until Galaxy wedding convoy celebration ends*/
  weddingConvoyUntil: number;
  convoySponsorName?: string;
}

export interface RoleAssignments {
  halaybasi: string | null;
  sagdic: string | null;
  gelin: string | null;
  damat: string | null;
  davulcu: string | null;
  zurnaci: string | null;
}

export interface QueuedGiftItem {
  username: string;
  giftName: string;
  diamonds: number;
}

export interface FortuneWheelResult {
  id: string;
  sponsorName: string;
  rewardLabel: string;
  rewardKey: 'double_points' | 'super_speed' | 'instant_shield' | 'bonus_diamonds';
  createdAt: number;
}

export interface RoundSummary {
  roundNumber: number;
  mode: GameMode;
  winnerTitle: string;
  winnerSubtitle: string;
  winnerColor?: string;
  topPlayers: { username: string; diamonds: number }[];
  endedAt: number;
}

export interface ConnectionStatus {
  mode: 'idle' | 'connecting' | 'live' | 'demo' | 'error';
  tiktokUsername?: string;
  demoIntensity: DemoIntensity;
  viewerCount: number;
  errorMessage?: string;
  provider?: 'tiktok-live-connector' | 'euler-ws' | 'demo';
}

export interface GameStateSnapshot {
  mode: GameMode;
  theme: SceneTheme;
  roundNumber: number;
  roundDurationSec: number;
  roundEndsAt: number;
  serverTime: number;
  lastJoinedUsername: string | null;
  players: PlayerState[];
  roles: RoleAssignments;
  agaPlayerId: string | null;
  teamScores: {
    kiz: number;
    oglan: number;
  };
  cityScores: CityScore[];
  effects: ActiveEffectState;
  cozkuMeter: number;
  cozkuFeverUntil: number;
  doublePointsUntil: number;
  bonusRoundEndsAt: number;
  fortuneWheel: FortuneWheelResult | null;
  duel: ActiveDuel | null;
  sessionStats: SessionStats;
  persistentStats: PersistentStats;
  joinQueueCount: number;
  queuedEvents: QueuedGiftItem[];
  bannedUsernames: string[];
  giftOverrides: Partial<Record<GiftActionType, string[]>>;
  connection: ConnectionStatus;
  lastRoundSummary: RoundSummary | null;
}

export type CrowdReactionKind = 'applause' | 'mendil' | 'shield' | 'shatter' | 'boost' | 'celebrate';

export interface VisualEvent {
  id: string;
  type:
    | 'chat'
    | 'gift'
    | 'like'
    | 'member'
    | 'follow'
    | 'share'
    | 'confetti'
    | 'fireworks'
    | 'shield_break'
    | 'announcement';
  username: string;
  nickname: string;
  message?: string;
  giftAction?: GiftActionType;
  giftName?: string;
  diamonds?: number;
  repeatCount?: number;
  isStreakProgress?: boolean;
  isHalayJoin?: boolean;
  cozkuTriggered?: boolean;
  crowdReaction?: CrowdReactionKind;
  banner?: BannerAlert;
  ttsText?: string;
  soundCue?:
    | 'zurna'
    | 'davul'
    | 'mendil'
    | 'shield'
    | 'shatter'
    | 'galaxy'
    | 'join'
    | 'confetti'
    | 'winner'
    | 'applause';
  timestamp: number;
}

export interface ClientToServerEvents {
  'connect:tiktok': (payload: { username: string; wsBridgeUrl?: string }) => void;
  'disconnect:tiktok': () => void;
  'demo:start': (payload: { intensity: DemoIntensity }) => void;
  'demo:stop': () => void;
  'demo:intensity': (payload: { intensity: DemoIntensity }) => void;
  'game:set_mode': (payload: { mode: GameMode }) => void;
  'game:set_theme': (payload: { theme: SceneTheme }) => void;
  'game:next_round': () => void;
  'game:set_round_duration': (payload: { seconds: number }) => void;
  'streamer:confetti': () => void;
  'streamer:clear_stage': () => void;
  'streamer:clear_queue': () => void;
  'streamer:trigger_bonus': () => void;
  'streamer:greet': (payload: { username?: string; text?: string }) => void;
  'streamer:start_duel': () => void;
  'streamer:ban_user': (payload: { username: string }) => void;
  'streamer:unban_user': (payload: { username: string }) => void;
  'streamer:set_gift_overrides': (payload: { action: GiftActionType; keywords: string[] }) => void;
  'streamer:test_gift': (payload: {
    giftAction: GiftActionType;
    username?: string;
    repeatCount?: number;
  }) => void;
  'streamer:test_chat': (payload: { username?: string; comment: string }) => void;
}

export interface ServerToClientEvents {
  'game:state': (state: GameStateSnapshot) => void;
  'game:event': (event: VisualEvent) => void;
}
