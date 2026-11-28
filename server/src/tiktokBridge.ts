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

  constructor(private readonly engine: GameEngine) {}

  public async connect(rawUsername: string, wsBridgeUrl?: string): Promise<void> {
    await this.disconnectInternal(false);

    const username = rawUsername.replace(/^@/, '').trim();
    if (!username && !wsBridgeUrl) {
      this.engine.updateConnectionStatus({
        mode: 'error',
        errorMessage: 'Lütfen geçerli bir TikTok @kullanici_adi girin.',
      });
      return;
    }

    this.activeUsername = username;
    this.activeWsBridgeUrl = wsBridgeUrl;
    this.shouldReconnect = true;
    this.engine.updateConnectionStatus({
      mode: 'connecting',
      tiktokUsername: username,
      errorMessage: undefined,
      provider: wsBridgeUrl ? 'euler-ws' : 'tiktok-live-connector',
    });

    if (wsBridgeUrl && wsBridgeUrl.trim().length > 0) {
      this.connectExternalWebSocket(wsBridgeUrl.trim(), username);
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
        if (this.connection === conn) {
          this.scheduleReconnect();
        }
      });

      emitter.on(ControlEvent.ERROR, (err: any) => {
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
        const { userId, uname, nickname, level, avatarUrl } = this.extractUser(data);
        const comment = String(data.content ?? data.comment ?? '').trim();
        if (comment) {
          this.engine.handleChat(userId, uname, nickname, comment, level, avatarUrl);
        }
      });

      emitter.on(WebcastEvent.GIFT, (data: any) => {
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
          giftObj.type ?? giftObj.giftType ?? data.giftType ?? (giftObj.combo ? 1 : 0)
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
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        const likeCount = Number(data.count ?? data.likeCount ?? 1);
        this.engine.handleLike(userId, uname, nickname, likeCount, avatarUrl);
      });

      emitter.on(WebcastEvent.MEMBER, (data: any) => {
        const { userId, uname, nickname, level, avatarUrl } = this.extractUser(data);
        this.engine.handleMemberJoin(userId, uname, nickname, level, avatarUrl);
      });

      emitter.on(WebcastEvent.FOLLOW, (data: any) => {
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        this.engine.handleSocial('follow', userId, uname, nickname, avatarUrl);
      });

      emitter.on(WebcastEvent.SHARE, (data: any) => {
        const { userId, uname, nickname, avatarUrl } = this.extractUser(data);
        this.engine.handleSocial('share', userId, uname, nickname, avatarUrl);
      });

      emitter.on(WebcastEvent.ROOM_USER, (data: any) => {
        const rawCount = data?.totalUser ?? data?.viewerCount ?? data?.total;
        const parsed = Number(rawCount);
        if (Number.isFinite(parsed) && parsed > 0) {
          this.engine.updateConnectionStatus({ viewerCount: parsed });
        }
      });

      await conn.connect();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.engine.updateConnectionStatus({
        mode: 'error',
        tiktokUsername: username,
        errorMessage: `Canlı yayına bağlanılamadı (@${username} yayında olmayabilir): ${msg}`,
      });
    }
  }

  /**
   * EulerStream / TikFinity compatible WebSocket bridge adapter.
   * Accepts JSON packets with { event: 'chat'|'gift'|'like'|'member'|'follow'|'share', data: ... }
   */
  private connectExternalWebSocket(url: string, username: string): void {
    try {
      const ws = new WebSocket(url);
      this.wsBridge = ws;

      ws.on('open', () => {
        this.engine.updateConnectionStatus({
          mode: 'live',
          tiktokUsername: username || 'Euler/TikFinity',
          provider: 'euler-ws',
          viewerCount: 1,
          errorMessage: undefined,
        });
      });

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as { event?: string; type?: string; data?: any };
          const ev = (msg.event ?? msg.type ?? '').toLowerCase();
          const data = msg.data ?? msg;
          const uname = String(data.uniqueId ?? data.username ?? 'izleyici');
          const nickname = String(data.nickname ?? uname);
          const userId = String(data.userId ?? uname);

          if (ev === 'chat' && data.comment) {
            this.engine.handleChat(userId, uname, nickname, String(data.comment), Number(data.level ?? 1));
          } else if (ev === 'gift') {
            this.engine.handleIncomingGift({
              userId,
              username: uname,
              nickname,
              giftId: data.giftId ?? data.giftName ?? 'gift',
              giftName: String(data.giftName ?? 'Gift'),
              diamondCount: Number(data.diamondCount ?? 1),
              repeatCount: Number(data.repeatCount ?? 1),
              giftType: Number(data.giftType ?? 0),
              repeatEnd: Boolean(data.repeatEnd ?? true),
              groupId: data.groupId ? String(data.groupId) : undefined,
            });
          } else if (ev === 'like') {
            this.engine.handleLike(userId, uname, nickname, Number(data.likeCount ?? 1));
          } else if (ev === 'member') {
            this.engine.handleMemberJoin(userId, uname, nickname);
          } else if (ev === 'follow' || ev === 'share') {
            this.engine.handleSocial(ev, userId, uname, nickname);
          }
        } catch {
          // Ignore malformed bridge frames
        }
      });

      ws.on('error', (err) => {
        this.engine.updateConnectionStatus({
          mode: 'error',
          errorMessage: `WebSocket köprüsü hatası: ${err.message}`,
        });
      });

      ws.on('close', () => {
        if (this.wsBridge === ws) {
          this.engine.updateConnectionStatus({ mode: 'idle', viewerCount: 0 });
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
    await this.disconnectInternal(true);
  }

  private async disconnectInternal(stopReconnect: boolean): Promise<void> {
    if (stopReconnect) {
      this.shouldReconnect = false;
      this.reconnectAttempts = 0;
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
    }
    if (this.connection) {
      try {
        await this.connection.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.connection = null;
    }
    if (this.wsBridge) {
      try {
        this.wsBridge.close();
      } catch {
        // Ignore close errors
      }
      this.wsBridge = null;
    }
    if (stopReconnect) {
      this.activeUsername = null;
      this.activeWsBridgeUrl = undefined;
      this.engine.updateConnectionStatus({
        mode: 'idle',
        tiktokUsername: undefined,
        viewerCount: 0,
        errorMessage: undefined,
        provider: undefined,
      });
    }
  }

  private scheduleReconnect(): void {
    if (!this.shouldReconnect || !this.activeUsername || this.reconnectTimer) return;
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
      if (this.shouldReconnect && this.activeUsername) {
        void this.connect(this.activeUsername, this.activeWsBridgeUrl);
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
      user.displayId ?? user.uniqueId ?? data?.displayId ?? data?.uniqueId ?? 'izleyici'
    );
    const userId = String(
      user.id ?? user.userId ?? data?.userId ?? (uname !== 'izleyici' ? uname : Date.now())
    );
    const nickname = String(user.nickname ?? data?.nickname ?? uname);
    const level = Number(user.payGrade?.level ?? user.userHonor?.level ?? 1) || 1;
    const avatarUrl: string | undefined =
      user.avatarThumb?.url?.[0] ??
      user.avatarThumb?.urlList?.[0] ??
      user.profilePictureUrl ??
      undefined;
    return { userId, uname, nickname, level, avatarUrl };
  }
}
