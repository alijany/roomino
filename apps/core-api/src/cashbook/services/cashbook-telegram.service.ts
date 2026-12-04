import { EntityManager } from '@mikro-orm/postgresql';
import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegramBotService } from '../../notification/services/telegram-bot.service';
import { SiteSettingEntity } from '../../settings/site-setting.entity';

const KEY = 'cashbook.telegramGroup';
const LINK_PREFIX = 'cash';
const DEFAULT_APP_URL = 'https://life.tesmino.com';

interface Group {
  chatId: number;
  title: string;
}

interface NewRequest {
  id: number;
  title: string;
  amountRial: number;
  requester?: string;
  link?: string;
}

export interface AnnouncedFile {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

interface Button {
  text: string;
  url: string;
}

/** How long a new request waits for its files before going out without them. */
const FILE_WAIT_MS = 60_000;

/**
 * The finance team's Telegram group: connected from the cashbook settings, told
 * once about each new payment request instead of messaging people one by one.
 */
@Injectable()
export class CashbookTelegramService implements OnModuleInit {
  private readonly logger = new Logger(CashbookTelegramService.name);
  /** New requests whose files are still uploading. */
  private readonly waiting = new Map<
    number,
    {
      request: NewRequest;
      expected: number;
      files: AnnouncedFile[];
      timer: NodeJS.Timeout;
    }
  >();

  constructor(
    private readonly bot: TelegramBotService,
    private readonly em: EntityManager,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    this.bot.registerGroupHandler(LINK_PREFIX, async (group) => {
      await this.save(group);
      return 'این گروه وصل شد. درخواست‌های پرداخت جدید را همین‌جا خبر می‌دهم.';
    });
  }

  async status() {
    const group = await this.group();
    return {
      botReady: this.bot.enabled,
      group: group ? { title: group.title } : null,
    };
  }

  link() {
    this.assertBot();
    return { url: this.bot.createGroupLinkUrl(LINK_PREFIX) };
  }

  async disconnect() {
    await this.em.fork().nativeDelete(SiteSettingEntity, { key: KEY });
    return this.status();
  }

  async test() {
    this.assertBot();
    const group = await this.group();
    if (!group) throw new BadRequestException('گروهی وصل نیست');
    try {
      await this.send(group, 'پیام آزمایشی: اتصال گروه برقرار است.');
    } catch (error) {
      this.logger.warn(`Telegram group test: ${(error as Error).message}`);
      throw new BadRequestException(
        'پیام نرسید. بررسی کنید ربات هنوز عضو گروه است.',
      );
    }
    return { success: true };
  }

  /**
   * A request is saved before its files are uploaded, so with `fileCount` the
   * message waits for them (see `addFile`).
   */
  newRequest(request: NewRequest, fileCount = 0) {
    if (!fileCount) {
      void this.announce(request, []);
      return;
    }
    const timer = setTimeout(() => this.flush(request.id), FILE_WAIT_MS);
    timer.unref();
    this.waiting.set(request.id, {
      request,
      expected: fileCount,
      files: [],
      timer,
    });
  }

  addFile(requestId: number, file: AnnouncedFile) {
    const entry = this.waiting.get(requestId);
    if (!entry) return;
    entry.files.push(file);
    if (entry.files.length >= entry.expected) this.flush(requestId);
  }

  private flush(requestId: number) {
    const entry = this.waiting.get(requestId);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.waiting.delete(requestId);
    void this.announce(entry.request, entry.files);
  }

  /** Never throws; says whether the group got it. */
  async announceRecurring(expense: {
    title: string;
    amount: string;
    /** Whole days left; 0 is today, negative is past. */
    days: number;
  }): Promise<boolean> {
    try {
      const group = this.bot.enabled ? await this.group() : null;
      if (!group) return false;
      const when =
        expense.days > 0
          ? `${expense.days.toLocaleString('fa-IR')} روز تا سررسید`
          : expense.days === 0
          ? 'امروز سررسید است'
          : 'سررسیدش گذشته';
      await this.send(
        group,
        [
          `🔁 هزینهٔ دوره‌ای — ${when}`,
          expense.title,
          `مبلغ: ${expense.amount}`,
        ].join('\n'),
        this.panelButton('/admin/finance/recurring'),
      );
      return true;
    } catch (error) {
      this.logger.warn(`Telegram group: ${(error as Error).message}`);
      return false;
    }
  }

  /** Telegram refuses a button to a local address. */
  private panelButton(path: string): Button | undefined {
    const base = (
      this.config.get<string>('APP_PUBLIC_URL') || DEFAULT_APP_URL
    ).replace(/\/+$/, '');
    return base.startsWith('https://')
      ? { text: 'دیدن در پنل', url: `${base}${path}` }
      : undefined;
  }

  /** Never throws. */
  private async announce(request: NewRequest, files: AnnouncedFile[]) {
    try {
      const group = this.bot.enabled ? await this.group() : null;
      if (!group) return;
      const amount = request.amountRial
        ? `${(request.amountRial / 10).toLocaleString('fa-IR')} تومان`
        : 'نامشخص';
      const text = [
        '🧾 درخواست پرداخت جدید',
        request.title,
        `مبلغ: ${amount}`,
        `ثبت‌کننده: ${request.requester || '—'}`,
        // A very long one would not fit a picture's caption.
        ...(request.link
          ? [
              request.link.length <= 600
                ? `لینک پرداخت: ${request.link}`
                : 'لینک پرداخت در پنل است',
            ]
          : []),
      ].join('\n');
      const button = this.panelButton(
        `/admin/finance/queue?request=${request.id}`,
      );

      const [first, ...rest] = files;
      if (!first) {
        await this.send(group, text, button);
        return;
      }
      try {
        await this.send(group, text, button, first);
      } catch (error) {
        // Telegram turns some pictures down; the news still has to arrive.
        this.logger.warn(`Telegram group file: ${(error as Error).message}`);
        await this.send(group, text, button);
      }
      for (const file of rest) {
        await this.bot.sendFile((await this.group())!.chatId, file);
      }
    } catch (error) {
      this.logger.warn(`Telegram group: ${(error as Error).message}`);
    }
  }

  private assertBot() {
    if (!this.bot.enabled) {
      throw new BadRequestException('ربات تلگرام هنوز تنظیم نشده است');
    }
  }

  /** A group turned into a supergroup gets a new id, which Telegram tells. */
  private async send(
    group: Group,
    text: string,
    button?: Button,
    file?: AnnouncedFile,
  ) {
    const post = (chatId: number) =>
      file
        ? this.bot.sendFile(chatId, file, text, button)
        : this.bot.send(chatId, text, button);
    try {
      await post(group.chatId);
    } catch (error) {
      const moved = (
        error as {
          response?: {
            data?: { parameters?: { migrate_to_chat_id?: number } };
          };
        }
      ).response?.data?.parameters?.migrate_to_chat_id;
      if (!moved) throw error;
      await this.save({ ...group, chatId: moved });
      await post(moved);
    }
  }

  private async group(): Promise<Group | null> {
    const row = await this.em.fork().findOne(SiteSettingEntity, { key: KEY });
    return (row?.value as Group) ?? null;
  }

  private async save(value: Group) {
    const em = this.em.fork();
    const row =
      (await em.findOne(SiteSettingEntity, { key: KEY })) ??
      em.create(SiteSettingEntity, { key: KEY, value } as never);
    row.value = value;
    await em.flush();
  }
}
