import type { DemoIntensity, GiftActionType } from '../../shared/types.js';
import type { GameEngine } from './gameEngine.js';

interface BotProfile {
  id: string;
  username: string;
  nickname: string;
  level: number;
  plate: string;
  team: 'kiz' | 'oglan';
}

const DEMO_BOTS: BotProfile[] = [
  { id: 'bot_ebru46', username: 'Ebru46', nickname: 'Ebru46', level: 17, plate: '46', team: 'kiz' },
  { id: 'bot_mehmet26', username: 'Mehmet26', nickname: 'Mehmet26', level: 24, plate: '26', team: 'oglan' },
  { id: 'bot_can52', username: 'Can52', nickname: 'Can52', level: 29, plate: '52', team: 'oglan' },
  { id: 'bot_murat22', username: 'Murat22', nickname: 'Murat22', level: 21, plate: '22', team: 'oglan' },
  { id: 'bot_zeynep34', username: 'Zeynep34', nickname: 'Zeynep34', level: 19, plate: '34', team: 'kiz' },
  { id: 'bot_ahmet06', username: 'Ahmet06', nickname: 'Ahmet06', level: 15, plate: '06', team: 'oglan' },
  { id: 'bot_elif35', username: 'Elif35', nickname: 'Elif35', level: 12, plate: '35', team: 'kiz' },
  { id: 'bot_burak27', username: 'Burak27', nickname: 'Burak27', level: 22, plate: '27', team: 'oglan' },
  { id: 'bot_selin38', username: 'Selin38', nickname: 'Selin38', level: 16, plate: '38', team: 'kiz' },
  { id: 'bot_emre61', username: 'Emre61', nickname: 'Emre61', level: 18, plate: '61', team: 'oglan' },
  { id: 'bot_merve01', username: 'Merve01', nickname: 'Merve01', level: 14, plate: '01', team: 'kiz' },
  { id: 'bot_yusuf16', username: 'Yusuf16', nickname: 'Yusuf16', level: 20, plate: '16', team: 'oglan' },
  { id: 'bot_deniz07', username: 'Deniz07', nickname: 'Deniz07', level: 11, plate: '07', team: 'kiz' },
  { id: 'bot_kemal63', username: 'Kemal63', nickname: 'Kemal63', level: 25, plate: '63', team: 'oglan' },
  { id: 'bot_ayse42', username: 'Ayse42', nickname: 'Ayşe42', level: 13, plate: '42', team: 'kiz' },
  { id: 'bot_onur55', username: 'Onur55', nickname: 'Onur55', level: 10, plate: '55', team: 'oglan' },
];

const CHAT_LINES = [
  'oyna oyna',
  'selamlar',
  'memleket',
  'halay başlasın!',
  'helal olsun',
  'süper yayın',
  'hayde kalkın',
  'çalsın davullar',
  'düğün var dediler geldik',
];

const GIFT_WEIGHTS: Array<{ action: GiftActionType; name: string; diamonds: number; weight: number }> = [
  { action: 'rose', name: 'Gül', diamonds: 1, weight: 32 },
  { action: 'finger_heart', name: 'Parmak Kalp', diamonds: 5, weight: 25 },
  { action: 'perfume', name: 'Parfüm', diamonds: 20, weight: 16 },
  { action: 'donut', name: 'Donut', diamonds: 30, weight: 14 },
  { action: 'cap_mustache', name: 'Şapka ve Bıyık', diamonds: 99, weight: 6 },
  { action: 'hand_hearts', name: 'El Kalpleri', diamonds: 100, weight: 4 },
  { action: 'sunglasses', name: 'Güneş Gözlüğü', diamonds: 199, weight: 2 },
  { action: 'galaxy', name: 'Galaksi', diamonds: 1000, weight: 1 },
];

export class DemoSimulator {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private intensity: DemoIntensity = 'medium';
  private giftSeq = 0;

  constructor(private readonly engine: GameEngine) {}

  public isRunning(): boolean {
    return this.running;
  }

  public start(intensity: DemoIntensity = 'medium'): void {
    this.intensity = intensity;
    if (this.running) {
      this.reschedule();
      this.engine.updateConnectionStatus({
        mode: 'demo',
        demoIntensity: intensity,
        provider: 'demo',
        viewerCount: intensity === 'chaos' ? 148 : intensity === 'medium' ? 64 : 24,
        errorMessage: undefined,
      });
      return;
    }

    this.running = true;
    this.engine.updateConnectionStatus({
      mode: 'demo',
      demoIntensity: intensity,
      provider: 'demo',
      viewerCount: intensity === 'chaos' ? 148 : intensity === 'medium' ? 64 : 24,
      errorMessage: undefined,
    });

    // Seed initial lively wedding circle immediately so the stage looks alive from second 0
    this.seedInitialCrowd();
    this.reschedule();
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.engine.updateConnectionStatus({
      mode: 'idle',
      viewerCount: 0,
      provider: undefined,
    });
  }

  public setIntensity(intensity: DemoIntensity): void {
    this.intensity = intensity;
    if (this.running) {
      this.engine.updateConnectionStatus({
        demoIntensity: intensity,
        viewerCount: intensity === 'chaos' ? 148 : intensity === 'medium' ? 64 : 24,
      });
      this.reschedule();
    }
  }

  private seedInitialCrowd(): void {
    const initialCount = 10;
    for (let i = 0; i < initialCount; i++) {
      const bot = DEMO_BOTS[i];
      const snapshot = this.engine.getSnapshot();
      const comment =
        snapshot.mode === 'memleket'
          ? `!${bot.plate} selamlar!`
          : snapshot.mode === 'kiz_oglan'
            ? `${bot.team === 'kiz' ? 'kız' : 'oğlan'} tarafı hazır!`
            : CHAT_LINES[i % CHAT_LINES.length];

      // Entry requires at least 1 Gül (Rose); skipQueue on initial boot seed
      this.engine.handleIncomingGift({
        simulated: true,
        skipQueue: true,
        userId: bot.id,
        username: bot.username,
        nickname: bot.nickname,
        level: bot.level,
        giftId: 'rose',
        giftName: 'Gül',
        diamondCount: 1,
        repeatCount: 1,
        giftType: 0,
        repeatEnd: true,
      });
      this.engine.handleChat(bot.id, bot.username, bot.nickname, comment, bot.level);
    }

    // Seed initial roles so the podium immediately comes alive (skipQueue on boot)
    this.engine.handleIncomingGift({
      simulated: true,
      skipQueue: true,
      userId: DEMO_BOTS[0].id,
      username: DEMO_BOTS[0].username,
      nickname: DEMO_BOTS[0].nickname,
      level: DEMO_BOTS[0].level,
      giftId: 'perfume',
      giftName: 'Parfüm',
      diamondCount: 20,
      repeatCount: 2,
      giftType: 0,
      repeatEnd: true,
    });
    this.engine.handleIncomingGift({
      simulated: true,
      skipQueue: true,
      userId: DEMO_BOTS[1].id,
      username: DEMO_BOTS[1].username,
      nickname: DEMO_BOTS[1].nickname,
      level: DEMO_BOTS[1].level,
      giftId: 'donut',
      giftName: 'Donut',
      diamondCount: 30,
      repeatCount: 2,
      giftType: 0,
      repeatEnd: true,
    });
    this.engine.handleIncomingGift({
      simulated: true,
      skipQueue: true,
      userId: DEMO_BOTS[2].id,
      username: DEMO_BOTS[2].username,
      nickname: DEMO_BOTS[2].nickname,
      level: DEMO_BOTS[2].level,
      giftId: 'cap_mustache',
      giftName: 'Şapka ve Bıyık',
      diamondCount: 99,
      repeatCount: 1,
      giftType: 0,
      repeatEnd: true,
    });
    this.engine.handleIncomingGift({
      simulated: true,
      skipQueue: true,
      userId: DEMO_BOTS[4].id,
      username: DEMO_BOTS[4].username,
      nickname: DEMO_BOTS[4].nickname,
      level: DEMO_BOTS[4].level,
      giftId: 'rose',
      giftName: 'Gül',
      diamondCount: 1,
      repeatCount: 3,
      giftType: 0,
      repeatEnd: true,
    });
    this.engine.handleIncomingGift({
      simulated: true,
      skipQueue: true,
      userId: DEMO_BOTS[5].id,
      username: DEMO_BOTS[5].username,
      nickname: DEMO_BOTS[5].nickname,
      level: DEMO_BOTS[5].level,
      giftId: 'finger_heart',
      giftName: 'Parmak Kalp',
      diamondCount: 5,
      repeatCount: 2,
      giftType: 0,
      repeatEnd: true,
    });
  }

  private reschedule(): void {
    if (this.timer) clearInterval(this.timer);
    const intervalMs = this.intensity === 'chaos' ? 650 : this.intensity === 'medium' ? 1400 : 2800;
    this.timer = setInterval(() => this.step(), intervalMs);
  }

  private pickRandomBot(): BotProfile {
    return DEMO_BOTS[Math.floor(Math.random() * DEMO_BOTS.length)];
  }

  private pickWeightedGift() {
    const total = GIFT_WEIGHTS.reduce((acc, g) => acc + g.weight, 0);
    let r = Math.random() * total;
    for (const item of GIFT_WEIGHTS) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return GIFT_WEIGHTS[0];
  }

  private step(): void {
    const bot = this.pickRandomBot();
    const roll = Math.random();
    const snapshot = this.engine.getSnapshot();

    if (roll < 0.42 && snapshot.players.length > 0) {
      // Chat event from an existing halay participant
      const existing = snapshot.players[Math.floor(Math.random() * snapshot.players.length)];
      const matchingBot = DEMO_BOTS.find((b) => b.username === existing.username) ?? bot;
      let text = CHAT_LINES[Math.floor(Math.random() * CHAT_LINES.length)];
      if (snapshot.mode === 'memleket' && Math.random() < 0.65) {
        text = `!${matchingBot.plate} ${text}`;
      } else if (snapshot.mode === 'kiz_oglan' && Math.random() < 0.65) {
        text = `${matchingBot.team === 'kiz' ? 'kız' : 'oğlan'} ${text}`;
      }
      this.engine.handleChat(existing.id, existing.username, existing.nickname, text, existing.level);
    } else if (roll < 0.64 || snapshot.joinQueueCount >= 5) {
      // Like burst (also skip spawning extra demo gifts if queue already has 5+ items waiting)
      this.engine.handleLike(bot.id, bot.username, bot.nickname, Math.floor(Math.random() * 10) + 1);
    } else {
      // Gift (with realistic streak simulation for roses/finger hearts)
      const gift = this.pickWeightedGift();
      this.giftSeq += 1;
      const groupId = `demo_grp_${this.giftSeq}`;

      if ((gift.action === 'rose' || gift.action === 'finger_heart') && Math.random() < 0.5) {
        // Simulate 2-step streak: repeatEnd: false then repeatEnd: true
        const count = Math.floor(Math.random() * 4) + 2;
        this.engine.handleIncomingGift({
          simulated: true,
          userId: bot.id,
          username: bot.username,
          nickname: bot.nickname,
          level: bot.level,
          giftId: gift.action,
          giftName: gift.name,
          diamondCount: gift.diamonds,
          repeatCount: Math.max(1, count - 1),
          giftType: 1,
          repeatEnd: false,
          groupId,
        });
        setTimeout(() => {
          if (!this.running) return;
          this.engine.handleIncomingGift({
            simulated: true,
            userId: bot.id,
            username: bot.username,
            nickname: bot.nickname,
            level: bot.level,
            giftId: gift.action,
            giftName: gift.name,
            diamondCount: gift.diamonds,
            repeatCount: count,
            giftType: 1,
            repeatEnd: true,
            groupId,
          });
        }, 450);
      } else {
        this.engine.handleIncomingGift({
          simulated: true,
          userId: bot.id,
          username: bot.username,
          nickname: bot.nickname,
          level: bot.level,
          giftId: gift.action,
          giftName: gift.name,
          diamondCount: gift.diamonds,
          repeatCount: 1,
          giftType: 0,
          repeatEnd: true,
          groupId,
        });
      }
    }
  }
}
