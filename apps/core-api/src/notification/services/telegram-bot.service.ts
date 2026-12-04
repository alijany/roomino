import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { RequestContext } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import axios from 'axios';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  IntegrationSettingsService,
  TELEGRAM_SETTINGS_CHANGED,
  TelegramConfig,
} from '../../settings/integration-settings.service';
import { UserEntity } from '../../user/user.entity';

const LINK_TTL_MINUTES = 15;

interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    chat: { id: number; type: string; title?: string };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      message_id: number;
      text?: string;
      chat: { id: number; type: string };
    };
  };
}

/**
 * What a module does when someone presses one of its inline buttons: gets the
 * user and the button's data, answers with a line of text. `done` removes the
 * buttons from the message; otherwise they stay so the person can try again.
 */
export interface TelegramCallbackResult {
  text: string;
  done: boolean;
  /** A message of its own, sent after the buttons are replaced. */
  followUp?: string;
}
export type TelegramCallbackHandler = (
  userId: number,
  data: string,
) => Promise<TelegramCallbackResult>;

/** A group added through a module's link: answers with what to say in it. */
export type TelegramGroupHandler = (group: {
  chatId: number;
  title: string;
}) => Promise<string>;

/**
 * The Telegram bot: users press «اتصال تلگرام» in the panel, open the link it
 * gives and press Start; the bot then stores their chat id on the user.
 * Updates arrive by webhook when `TELEGRAM_WEBHOOK_URL` is set, otherwise by
 * long polling (works anywhere with outbound access).
 */
@Injectable()
export class TelegramBotService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(TelegramBotService.name);
  /** Bumped on every (re)start so a polling loop from an older setup ends. */
  private generation = 0;
  /** Button handlers by the prefix of their data (`ci:p:…` → `ci`). */
  private readonly callbackHandlers = new Map<
    string,
    TelegramCallbackHandler
  >();
  private readonly groupHandlers = new Map<string, TelegramGroupHandler>();
  /** Token, username and URLs as saved on the site-settings page (env as fallback). */
  private cfg: TelegramConfig = { apiBase: 'https://api.telegram.org' };

  constructor(
    private readonly config: ConfigService,
    private readonly em: EntityManager,
    private readonly integrations: IntegrationSettingsService,
  ) {}

  private get token(): string | undefined {
    return this.cfg.token;
  }

  /** Base URL of the Bot API; point it at a relay when Telegram is blocked. */
  get apiBase(): string {
    return this.cfg.apiBase;
  }

  get username(): string | undefined {
    return this.cfg.username;
  }

  get enabled(): boolean {
    return !!this.token && !!this.username;
  }

  get webhookSecret(): string {
    return createHmac('sha256', this.secret()).update('webhook').digest('hex');
  }

  private secret(): string {
    return this.config.get<string>('JWT_SECRET') || 'telegram-link';
  }

  // ── linking ────────────────────────────────────────────────────────────

  private sign(body: string): string {
    return createHmac('sha256', this.secret())
      .update(body)
      .digest('base64url')
      .slice(0, 16);
  }

  /** A short signed `start` payload: `<userId>_<expiry>_<signature>`. */
  createLinkUrl(userId: number): string {
    const expires = Math.floor(Date.now() / 60000) + LINK_TTL_MINUTES;
    const body = `${userId}_${expires.toString(36)}`;
    return `https://t.me/${this.username}?start=${body}_${this.sign(body)}`;
  }

  private readLinkCode(code: string): number | null {
    // The signature is base64url, so it may hold «_» itself.
    const [id, expires, ...rest] = code.split('_');
    const sig = rest.join('_');
    if (!id || !expires || !sig) return null;
    const expected = this.sign(`${id}_${expires}`);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    if (parseInt(expires, 36) < Math.floor(Date.now() / 60000)) return null;
    const userId = Number(id);
    return Number.isInteger(userId) ? userId : null;
  }

  async status(userId: number) {
    const user = await this.em.fork().findOne(UserEntity, { id: userId });
    return {
      enabled: this.enabled,
      connected: !!user?.chatId,
      botUsername: this.username ?? null,
    };
  }

  async disconnect(userId: number) {
    await this.em.fork().nativeUpdate(UserEntity, { id: userId }, {
      chatId: null,
    } as never);
    return { connected: false };
  }

  // ── groups ─────────────────────────────────────────────────────────────

  /** Opens Telegram to pick a group; the bot joins it and gets this code. */
  createGroupLinkUrl(prefix: string): string {
    const expires = Math.floor(Date.now() / 60000) + LINK_TTL_MINUTES;
    const body = `${prefix}_${expires.toString(36)}`;
    return `https://t.me/${this.username}?startgroup=${body}_${this.sign(
      body,
    )}`;
  }

  /** A module claims the groups added through links made with `prefix`. */
  registerGroupHandler(prefix: string, handler: TelegramGroupHandler) {
    this.groupHandlers.set(prefix, handler);
  }

  private async handleGroupMessage(
    message: NonNullable<TelegramUpdate['message']>,
  ) {
    const [command, payload] = (message.text ?? '').trim().split(/\s+/);
    if (command.split('@')[0] !== '/start' || !payload) return;
    const [prefix, expires, ...rest] = payload.split('_');
    const handler = this.groupHandlers.get(prefix);
    if (!handler || !expires) return;

    const expected = Buffer.from(this.sign(`${prefix}_${expires}`));
    const given = Buffer.from(rest.join('_'));
    const valid =
      given.length === expected.length &&
      timingSafeEqual(given, expected) &&
      parseInt(expires, 36) >= Math.floor(Date.now() / 60000);
    const chatId = message.chat.id;
    if (!valid) {
      return this.send(
        chatId,
        'این لینک نامعتبر یا منقضی است. از پنل دوباره «اتصال گروه» را بزنید.',
      );
    }
    const reply = await RequestContext.create(this.em, () =>
      handler({ chatId, title: message.chat.title ?? 'گروه' }),
    );
    await this.send(chatId, reply);
  }

  // ── receiving updates ──────────────────────────────────────────────────

  async onApplicationBootstrap() {
    await this.start();
  }

  /** The settings page saved new bot details: begin again with them. */
  @OnEvent(TELEGRAM_SETTINGS_CHANGED)
  async start() {
    const generation = ++this.generation;
    this.cfg = await this.integrations.telegram();
    if (!this.token || process.env.NODE_ENV === 'test') return;
    const webhookUrl = this.cfg.webhookUrl;
    try {
      if (webhookUrl) {
        await this.call('setWebhook', {
          url: webhookUrl,
          secret_token: this.webhookSecret,
          allowed_updates: ['message', 'callback_query'],
        });
        this.logger.log('Telegram webhook registered');
      } else {
        await this.call('deleteWebhook', {});
        void this.poll(generation);
        this.logger.log('Telegram long polling started');
      }
    } catch (error) {
      this.logger.error(`Telegram setup failed: ${(error as Error).message}`);
    }
  }

  onModuleDestroy() {
    this.generation++;
  }

  private async poll(generation: number) {
    let offset = 0;
    while (generation === this.generation) {
      try {
        const { data } = await axios.post(
          `${this.apiBase}/bot${this.token}/getUpdates`,
          {
            offset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query'],
          },
          { timeout: 35000 },
        );
        for (const update of (data.result ?? []) as TelegramUpdate[]) {
          offset = update.update_id + 1;
          await this.handleUpdate(update);
        }
      } catch (error) {
        this.logger.warn(`Telegram polling: ${(error as Error).message}`);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }

  /** A module claims the buttons whose data starts with `prefix:`. */
  registerCallbackHandler(prefix: string, handler: TelegramCallbackHandler) {
    this.callbackHandlers.set(prefix, handler);
  }

  private async handleCallback(
    query: NonNullable<TelegramUpdate['callback_query']>,
  ) {
    const chat = query.message?.chat;
    const answer = (text: string) =>
      this.call('answerCallbackQuery', {
        callback_query_id: query.id,
        text: text.slice(0, 200),
      });
    if (!chat || chat.type !== 'private' || !query.data) return;

    const handler = this.callbackHandlers.get(query.data.split(':')[0]);
    const user = await this.em.fork().findOne(UserEntity, { chatId: chat.id });
    if (!handler || !user) {
      await answer('این دکمه دیگر معتبر نیست.');
      return;
    }

    let result: TelegramCallbackResult;
    try {
      // A fresh context, as in a request: the modules' services use the shared
      // entity manager, which refuses to work outside one.
      const data = query.data;
      result = await RequestContext.create(this.em, () =>
        handler(user.id, data),
      );
    } catch (error) {
      this.logger.error(`Telegram button failed: ${(error as Error).message}`);
      result = { text: 'انجام نشد. لطفاً از پنل اقدام کنید.', done: false };
    }
    await answer(result.text);
    if (result.done && query.message) {
      // The buttons have done their job: show the outcome instead of them.
      await this.call('editMessageText', {
        chat_id: chat.id,
        message_id: query.message.message_id,
        text: `${query.message.text ?? ''}\n\n✅ ${result.text}`,
        reply_markup: { inline_keyboard: [] },
      });
    }
    if (result.done && result.followUp) {
      await this.send(chat.id, result.followUp);
    }
  }

  async handleUpdate(update: TelegramUpdate) {
    if (update.callback_query) {
      try {
        await this.handleCallback(update.callback_query);
      } catch (error) {
        this.logger.error(
          `Telegram update failed: ${(error as Error).message}`,
        );
      }
      return;
    }
    const message = update.message;
    if (!message?.text) return;
    if (message.chat.type !== 'private') {
      try {
        await this.handleGroupMessage(message);
      } catch (error) {
        this.logger.error(
          `Telegram update failed: ${(error as Error).message}`,
        );
      }
      return;
    }
    const chatId = message.chat.id;
    const [command, payload] = message.text.trim().split(/\s+/);

    try {
      if (command === '/start' && payload) {
        await this.link(chatId, payload);
      } else if (command === '/start') {
        const linked = await this.em.fork().findOne(UserEntity, { chatId });
        await this.send(
          chatId,
          linked
            ? `سلام ${
                linked.name ?? ''
              }! اتصال شما از قبل فعال است و اعلان‌ها را همین‌جا می‌فرستم. برای قطع: /stop`
            : 'برای دریافت اعلان‌ها، از پنل لایفی‌نو (پروفایل ← اتصال تلگرام) لینک اتصال را باز کنید.',
        );
      } else if (command === '/stop') {
        await this.em
          .fork()
          .nativeUpdate(UserEntity, { chatId }, { chatId: null } as never);
        await this.send(chatId, 'اتصال قطع شد و دیگر اعلانی نمی‌فرستم.');
      }
    } catch (error) {
      this.logger.error(`Telegram update failed: ${(error as Error).message}`);
    }
  }

  private async link(chatId: number, code: string) {
    const userId = this.readLinkCode(code);
    if (!userId) {
      return this.send(
        chatId,
        'این لینک نامعتبر یا منقضی است. از پنل دوباره «اتصال تلگرام» را بزنید.',
      );
    }
    const em = this.em.fork();
    const user = await em.findOne(UserEntity, { id: userId });
    if (!user) return this.send(chatId, 'کاربر پیدا نشد.');
    if (user.chatId === chatId) {
      return this.send(
        chatId,
        `${
          user.name ?? ''
        } عزیز، اتصال شما از قبل فعال بوده و نیازی به کار دیگری نیست. برای قطع: /stop`,
      );
    }
    // One Telegram account belongs to one user.
    await em.nativeUpdate(UserEntity, { chatId }, { chatId: null } as never);
    await em.nativeUpdate(UserEntity, { id: userId }, { chatId } as never);
    await this.send(
      chatId,
      `سلام ${
        user.name ?? ''
      }! اتصال انجام شد؛ از این به بعد اعلان‌ها را اینجا می‌فرستم. برای قطع: /stop`,
    );
  }

  // ── sending ────────────────────────────────────────────────────────────

  async send(
    chatId: number,
    text: string,
    button?: { text: string; url: string },
  ) {
    await this.call('sendMessage', {
      chat_id: chatId,
      text,
      ...(button && { reply_markup: { inline_keyboard: [[button]] } }),
    });
  }

  /** A picture shows in the chat; any other file arrives as a document. */
  async sendFile(
    chatId: number,
    file: { buffer: Buffer; filename: string; mimeType: string },
    caption?: string,
    button?: { text: string; url: string },
  ) {
    const photo = file.mimeType.startsWith('image/');
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append(
      photo ? 'photo' : 'document',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }),
      file.filename,
    );
    if (caption) form.append('caption', caption);
    if (button) {
      form.append(
        'reply_markup',
        JSON.stringify({ inline_keyboard: [[button]] }),
      );
    }
    await this.call(photo ? 'sendPhoto' : 'sendDocument', form);
  }

  private async call(method: string, body: object) {
    return axios.post(`${this.apiBase}/bot${this.token}/${method}`, body, {
      timeout: 15000,
    });
  }
}
