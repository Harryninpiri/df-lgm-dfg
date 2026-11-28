import { EventEmitter } from 'events';
import WebSocket from 'ws';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import type { GameEngine } from './gameEngine.js';

export class TikTokBridge {
  private connection: TikTokLiveConnection | null = null;
  private wsBridge: WebSocket | null = null;
  private activeUsername: string | null = null;
  private activeWsBridgeUrl: string | undefined = undefined;
  private shouldReconnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private generation = 0;

  constructor(private readonly engine: GameEngine) {}

  public async connect(rawUsername: string, wsBridgeUrl?: string): Promise<void> {
    const expectedGeneration = this.generation + 1;
    await this.disconnect();
    if (this.generation !== expectedGeneration) return;
    const username = rawUsername.trim().replace(/^@/, '').toLowerCase();
    const bridgeUrl = wsBridgeUrl?.trim() || undefined;
    if (!username && !bridgeUrl) {
      this.engine.updateConnectionStatus({
        mode: 'error',
        errorMessage: 'Lütfen geçerli bir TikTok kullanıcı adı girin.',
      });
      return;
    }

    this.activeUsername = username;
    this.activeWsBridgeUrl = bridgeUrl;
    this.shouldReconnect = true;
    await this.openConnection(username, bridgeUrl);
  }

  private async openConnection(username: string, wsBridgeUrl?: string): Promise<void> {
    const generation = ++this.generation;
    this.engine.updateConnectionStatus({
      mode: 'connecting',
      tiktokUsername: username,
      viewerCount: 0,
      errorMessage: undefined,
      provider: wsBridgeUrl ? 'euler-ws' : 'tiktok-live-connector',
    });

    if (wsBridgeUrl && wsBridgeUrl.trim().length > 0) {
      this.connectExternalWebSocket(wsBridgeUrl, username, generation);
      return;
    }

    try {
      const conn = new TikTokLiveConnection(username, {
        signApiKey: process.env.EULER_API_KEY || undefined,
        processInitialData: true,
        fetchRoomInfoOnConnect: false,
        enableExtendedGiftInfo: false,
      });

      this.connection = conn;
      const emitter = conn as unknown as EventEmitter;

      emitter.on(ControlEvent.CONNECTED, (state: unknown) => {
        if (generation !== this.generation) return;
        this.reconnectAttempts = 0;
        const roomState = state as { roomInfo?: { user_count?: number } } | undefined;
        this.engine.updateConnectionStatus({
          mode: 'live',
          tiktokUsername: username,
          viewerCount: roomState?.roomInfo?.user_count ?? 1,
          provider: 'tiktok-live-connector',
          errorMessage: undefined,
        });
      });

      emitter.on(ControlEvent.DISCONNECTED, () => {
        if (generation !== this.generation) return;
        if (this.connection === conn) {
          this.scheduleReconnect();
        }
      });

      emitter.on(ControlEvent.ERROR, (err: any) => {
        if (generation !== this.generation) return;
        const message =
          err instanceof Error
            ? err.message
            : err?.exception?.message || err?.info || JSON.stringify(err);
        this.engine.updateConnectionStatus({
          mode: 'error',
          tiktokUsername: username,
          errorMessage: `TikTok bağlantı hatası: ${message}`,
        });
      });

      emitter.on(WebcastEvent.CHAT, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, level, avatarUrl } = this.extractUser(data);
        const comment = String(data.content ?? data.comment ?? '').trim();
        if (comment) {
          this.engine.handleChat(userId, uname, nickname, comment, level, avatarUrl);
        }
      });

      emitter.on(WebcastEvent.GIFT, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, level, avatarUrl } = this.extractUser(data);
        const giftObj = data.gift || data.giftDetails || data.extendedGiftInfo || {};
        const giftId = data.giftId ?? giftObj.id ?? giftObj.giftId ?? 'unknown';
        const giftName = String(
          giftObj.name ?? giftObj.giftName ?? data.giftName ?? 'Gift'
        );
        const diamondCount = Number(
          giftObj.diamondCount ?? data.diamondCount ?? 1
        );
        const repeatCount = Number(data.repeatCount ?? 1);
        const giftType = Number(
          giftObj.combo ? 1 : (giftObj.type ?? giftObj.giftType ?? data.giftType ?? 0)
        );
        const repeatEnd = data.repeatEnd === 1 || data.repeatEnd === true;
        const groupId = data.groupId ? String(data.groupId) : undefined;

        this.engine.handleIncomingGift({
          userId,
          username: uname,
          nickname,
          avatarUrl,
          level,
          giftId,
          giftName,
          diamondCount,
          repeatCount,
          giftType,
          repeatEnd,
          groupId,
        });
      });

      emitter.on(WebcastEvent.LIKE, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        const likeCount = Number(data.count ?? data.likeCount ?? 1);
        this.engine.handleLike(userId, uname, nickname, likeCount, avatarUrl);
      });

      emitter.on(WebcastEvent.MEMBER, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, level, avatarUrl } = this.extractUser(data);
        this.engine.handleMemberJoin(userId, uname, nickname, level, avatarUrl);
      });

      emitter.on(WebcastEvent.FOLLOW, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        this.engine.handleSocial('follow', userId, uname, nickname, avatarUrl);
      });

      emitter.on(WebcastEvent.SHARE, (data: any) => {
        if (generation !== this.generation) return;
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        this.engine.handleSocial('share', userId, uname, nickname, avatarUrl);
      });

      emitter.on(WebcastEvent.ROOM_USER, (data: any) => {
        if (generation !== this.generation) return;
        const rawCount = data?.totalUser ?? data?.viewerCount ?? data?.total;
        const parsed = Number(rawCount);
        if (Number.isFinite(parsed) && parsed >= 0) {
          this.engine.updateConnectionStatus({ viewerCount: parsed });
        }
      });

      await conn.connect();
      if (generation !== this.generation) await conn.disconnect();
    } catch (err) {
      if (generation !== this.generation) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.engine.updateConnectionStatus({
        mode: 'error',
        tiktokUsername: username,
        errorMessage: `Canlı yayına bağlanılamadı (@${username} yayında olmayabilir): ${msg}`,
      });
      this.scheduleReconnect();
    }
  }

  /**
   * EulerStream / TikFinity compatible WebSocket bridge adapter.
   * Accepts JSON packets with { event: 'chat'|'gift'|'like'|'member'|'follow'|'share', data: ... }
   */
  private connectExternalWebSocket(url: string, username: string, generation: number): void {
    try {
      const ws = new WebSocket(url, { handshakeTimeout: 10000, maxPayload: 1024 * 1024 });
      this.wsBridge = ws;

      ws.on('open', () => {
        if (generation !== this.generation) return;
        this.reconnectAttempts = 0;
        this.engine.updateConnectionStatus({
          mode: 'live',
          tiktokUsername: username || 'Euler/TikFinity',
          provider: 'euler-ws',
          viewerCount: 1,
          errorMessage: undefined,
        });
      });

      ws.on('message', (raw) => {
        if (generation !== this.generation) return;
        try {
          const msg = JSON.parse(raw.toString()) as { event?: string; type?: string; data?: any };
          const ev = (msg.event ?? msg.type ?? '').toLowerCase();
          const data = msg.data ?? msg;
          const { uname, nickname, userId, level, avatarUrl } = this.extractUser(data);

          const comment = data.comment ?? data.content;
          if (ev === 'chat' && typeof comment === 'string' && comment.trim()) {
            this.engine.handleChat(userId, uname, nickname, comment, level, avatarUrl);
          } else if (ev === 'gift') {
            const gift = data.gift ?? data.giftDetails ?? {};
            this.engine.handleIncomingGift({
              userId,
              username: uname,
              nickname,
              giftId: data.giftId ?? gift.id ?? data.giftName ?? 'gift',
              giftName: String(data.giftName ?? gift.name ?? 'Gift'),
              diamondCount: Number(data.diamondCount ?? gift.diamondCount ?? 1),
              repeatCount: Number(data.repeatCount ?? 1),
              giftType: Number(gift.combo ? 1 : (data.giftType ?? gift.type ?? 0)),
              repeatEnd: data.repeatEnd === undefined || [true, 1, '1', 'true'].includes(data.repeatEnd),
              groupId: data.groupId ? String(data.groupId) : undefined,
            });
          } else if (ev === 'like') {
            this.engine.handleLike(userId, uname, nickname, Number(data.likeCount ?? data.count ?? 1), avatarUrl);
          } else if (ev === 'member') {
            this.engine.handleMemberJoin(userId, uname, nickname, level, avatarUrl);
          } else if (ev === 'follow' || ev === 'share') {
            this.engine.handleSocial(ev, userId, uname, nickname, avatarUrl);
          }
        } catch {
          // Ignore malformed bridge frames
        }
      });

      ws.on('error', (err) => {
        if (generation !== this.generation) return;
        this.engine.updateConnectionStatus({
          mode: 'error',
          errorMessage: `WebSocket köprüsü hatası: ${err.message}`,
        });
      });

      ws.on('close', () => {
        if (generation !== this.generation) return;
        if (this.wsBridge === ws) {
          this.wsBridge = null;
          this.scheduleReconnect();
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.engine.updateConnectionStatus({
        mode: 'error',
        errorMessage: `WebSocket adresi geçersiz: ${msg}`,
      });
    }
  }

  public async disconnect(): Promise<void> {
    this.generation += 1;
    await this.disconnectInternal();
  }

  private disconnectInternal(): Promise<void> {
    this.shouldReconnect = false;
    this.reconnectAttempts = 0;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.activeUsername = null;
    this.activeWsBridgeUrl = undefined;
    const connection = this.connection;
    this.connection = null;
    this.wsBridge?.terminate();
    this.wsBridge = null;
    this.engine.updateConnectionStatus({
      mode: 'idle', tiktokUsername: undefined, viewerCount: 0,
      errorMessage: undefined, provider: undefined,
    });
    return connection?.disconnect().catch(() => {}) ?? Promise.resolve();
  }

  private scheduleReconnect(): void {
    if (!this.shouldReconnect || this.activeUsername === null || this.reconnectTimer) return;
    if (this.reconnectAttempts >= 8) {
      this.engine.updateConnectionStatus({
        mode: 'error',
        viewerCount: 0,
        errorMessage: `Canlı yayın bağlantısı kesildi (@${this.activeUsername} yeniden bağlanılamadı).`,
      });
      this.shouldReconnect = false;
      return;
    }

    this.reconnectAttempts += 1;
    const delayMs = Math.min(15_000, 3000 + this.reconnectAttempts * 1500);
    this.engine.updateConnectionStatus({
      mode: 'connecting',
      viewerCount: 0,
      errorMessage: `Bağlantı koptu, yeniden bağlanılıyor (${this.reconnectAttempts}/8)...`,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect && this.activeUsername !== null) {
        void this.openConnection(this.activeUsername, this.activeWsBridgeUrl);
      }
    }, delayMs);
  }

  public getActiveUsername(): string | null {
    return this.activeUsername;
  }

  private extractUser(data: any): {
    userId: string;
    uname: string;
    nickname: string;
    level: number;
    avatarUrl?: string;
  } {
    const user = data?.user || data || {};
    const uname = String(
      user.displayId ?? user.uniqueId ?? user.username ?? data?.displayId ?? data?.uniqueId ?? data?.username ?? 'izleyici'
    );
    const userId = String(
      user.id ?? user.userId ?? data?.userId ?? (uname !== 'izleyici' ? uname : Date.now())
    );
    const nickname = String(user.nickname ?? data?.nickname ?? uname);
    const level = Number(user.payGrade?.level ?? user.userHonor?.level ?? data?.level ?? 1) || 1;
    const avatarUrl: string | undefined =
      user.avatarThumb?.url?.[0] ??
      user.avatarThumb?.urlList?.[0] ??
      user.profilePictureUrl ??
      undefined;
    return { userId, uname, nickname, level, avatarUrl };
  }
}
