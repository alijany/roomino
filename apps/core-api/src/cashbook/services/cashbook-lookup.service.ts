import { EntityManager } from '@mikro-orm/postgresql';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { CATALOG } from '../cashbook.catalog';
import { CashKind } from '../cashbook.constants';
import {
  CreateCashAccountDto,
  CreateCashCategoryDto,
  CreateCashCounterpartyDto,
  CreateCashTagDto,
  UpdateCashAccountDto,
  UpdateCashCategoryDto,
  UpdateCashCounterpartyDto,
  UpdateCashTagDto,
} from '../dtos/cashbook.dto';
import { ACCOUNT_CATALOG } from '../cashbook.accounts.catalog';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashCategoryEntity } from '../entities/cash-category.entity';
import { normalizeName } from '../utils/cashbook-name.util';
import { CashCounterpartyEntity } from '../entities/cash-counterparty.entity';
import { CashTagEntity } from '../entities/cash-tag.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

/**
 * Accounts, categories, counterparties and tags. Anything a transaction has
 * used is deactivated rather than removed, so history never loses a name.
 */
@Injectable()
export class CashbookLookupService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CashbookLookupService.name);

  constructor(private readonly em: EntityManager) {}

  /** First boot: fill the category list and the company's accounts from their catalogs. */
  async onApplicationBootstrap() {
    const em = this.em.fork();

    const categoryCount = await em.count(CashCategoryEntity);
    if (categoryCount > 0) {
      const have = new Set(
        (await em.find(CashCategoryEntity, {})).map((c) => c.code),
      );
      const later = CATALOG.filter((c) => c.addedLater && !have.has(c.code));
      later.forEach((item, index) =>
        em.persist(
          em.create(CashCategoryEntity, {
            ...item,
            sortOrder: categoryCount + index,
          }),
        ),
      );
      if (later.length) await em.flush();
    } else {
      CATALOG.forEach((item, index) =>
        em.persist(
          em.create(CashCategoryEntity, { ...item, sortOrder: index }),
        ),
      );
      await em.flush();
      this.logger.log(`${CATALOG.length} سرفصل پیش‌فرض دفتر نقدی ساخته شد`);
    }

    // Only codes not there yet are added, so edits and renames are never undone.
    const have = new Set(
      (await em.find(CashAccountEntity, { tasminoCode: { $ne: null } })).map(
        (a) => a.tasminoCode,
      ),
    );
    const missing = ACCOUNT_CATALOG.filter((a) => !have.has(a.tasminoCode));
    missing.forEach((item) => em.persist(em.create(CashAccountEntity, item)));
    if (missing.length) {
      await em.flush();
      this.logger.log(`${missing.length} حساب پیش‌فرض دفتر نقدی ساخته شد`);
    }
  }

  // --- reading ---------------------------------------------------------------

  async meta(canSeeUnofficial: boolean) {
    const [accounts, categories, counterparties, tags] = await Promise.all([
      this.em.find(
        CashAccountEntity,
        canSeeUnofficial ? {} : { official: true },
        { orderBy: { sortOrder: 'ASC', name: 'ASC' } },
      ),
      this.em.find(
        CashCategoryEntity,
        {},
        { orderBy: { sortOrder: 'ASC', code: 'ASC' } },
      ),
      this.em.find(CashCounterpartyEntity, {}, { orderBy: { name: 'ASC' } }),
      this.em.find(CashTagEntity, {}, { orderBy: { name: 'ASC' } }),
    ]);
    return { accounts, categories, counterparties, tags };
  }

  // --- accounts --------------------------------------------------------------

  async createAccount(dto: CreateCashAccountDto, canSeeUnofficial: boolean) {
    if (dto.official === false && !canSeeUnofficial) {
      throw new ForbiddenException('ساخت حساب غیررسمی برای شما مجاز نیست');
    }
    const last = await this.em.findOne(
      CashAccountEntity,
      {},
      { orderBy: { sortOrder: 'DESC' } },
    );
    const account = this.em.create(CashAccountEntity, {
      ...dto,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    });
    await this.em.persistAndFlush(account);
    return account;
  }

  /** Saves the order the finance team arranged: the first id is the busiest account. */
  async reorderAccounts(ids: number[], canSeeUnofficial: boolean) {
    const accounts = await this.em.find(
      CashAccountEntity,
      canSeeUnofficial ? {} : { official: true },
    );
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const listed = ids.filter((id) => byId.has(id));
    const rest = accounts
      .filter((a) => !listed.includes(a.id))
      .sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      );
    [...listed.map((id) => byId.get(id)!), ...rest].forEach(
      (account, index) => {
        account.sortOrder = index + 1;
      },
    );
    await this.em.flush();
    return { ok: true };
  }

  async updateAccount(
    id: number,
    dto: UpdateCashAccountDto,
    canSeeUnofficial: boolean,
  ) {
    const account = await this.em.findOne(CashAccountEntity, { id });
    if (!account || (!account.official && !canSeeUnofficial)) {
      throw new NotFoundException('حساب یافت نشد');
    }
    if (dto.official === false && !canSeeUnofficial) {
      throw new ForbiddenException('تغییر نوع حساب برای شما مجاز نیست');
    }
    this.em.assign(account, dto);
    await this.em.flush();
    return account;
  }

  // --- categories ------------------------------------------------------------

  async createCategory(dto: CreateCashCategoryDto) {
    const code = dto.code.trim();
    if (await this.em.count(CashCategoryEntity, { code })) {
      throw new ConflictException('این کد قبلاً برای سرفصل دیگری ثبت شده است');
    }
    const category = this.em.create(CashCategoryEntity, { ...dto, code });
    await this.em.persistAndFlush(category);
    return category;
  }

  async updateCategory(id: number, dto: UpdateCashCategoryDto) {
    const category = await this.em.findOne(CashCategoryEntity, { id });
    if (!category) throw new NotFoundException('سرفصل یافت نشد');
    this.em.assign(category, dto);
    await this.em.flush();
    return category;
  }

  // --- counterparties --------------------------------------------------------

  async createCounterparty(
    dto: CreateCashCounterpartyDto,
    canSeeUnofficial: boolean,
  ) {
    if (dto.official === false && !canSeeUnofficial) {
      throw new ForbiddenException('ثبت طرف‌حساب غیررسمی برای شما مجاز نیست');
    }
    const name = dto.name.trim();
    const key = normalizeName(name);
    const existing = (await this.em.find(CashCounterpartyEntity, {})).find(
      (c) => normalizeName(c.name) === key,
    );
    if (existing) return existing;
    const counterparty = this.em.create(CashCounterpartyEntity, {
      ...dto,
      name,
    } as never);
    await this.em.persistAndFlush(counterparty);
    return counterparty;
  }

  async updateCounterparty(
    id: number,
    dto: UpdateCashCounterpartyDto,
    canSeeUnofficial: boolean,
  ) {
    if (dto.official === false && !canSeeUnofficial) {
      throw new ForbiddenException('تغییر نوع طرف‌حساب برای شما مجاز نیست');
    }
    const counterparty = await this.em.findOne(CashCounterpartyEntity, { id });
    if (!counterparty) throw new NotFoundException('طرف‌حساب یافت نشد');
    this.em.assign(counterparty, dto);
    await this.em.flush();
    return counterparty;
  }

  // --- tags ------------------------------------------------------------------

  async createTag(dto: CreateCashTagDto) {
    const name = dto.name.trim();
    const existing = await this.em.findOne(CashTagEntity, { name });
    if (existing) return existing;
    const tag = this.em.create(CashTagEntity, { ...dto, name });
    await this.em.persistAndFlush(tag);
    return tag;
  }

  async updateTag(id: number, dto: UpdateCashTagDto) {
    const tag = await this.em.findOne(CashTagEntity, { id });
    if (!tag) throw new NotFoundException('برچسب یافت نشد');
    const name = dto.name?.trim();
    if (
      name &&
      (await this.em.count(CashTagEntity, { name, id: { $ne: id } }))
    ) {
      throw new BadRequestException('برچسبی با این نام هست');
    }
    this.em.assign(tag, { ...dto, ...(name ? { name } : {}) });
    await this.em.flush();
    return tag;
  }

  /** Also takes it off every transaction that carries it. */
  async removeTag(id: number) {
    const tag = await this.em.findOne(CashTagEntity, { id });
    if (!tag) throw new NotFoundException('برچسب یافت نشد');
    await this.em.removeAndFlush(tag);
    return { ok: true };
  }

  // --- helpers used by transactions and import --------------------------------

  /** A category's direction must match the transaction's kind. */
  categoryFits(category: CashCategoryEntity, kind: CashKind) {
    return category.direction === kind;
  }

  async inUse(entity: 'account' | 'category' | 'counterparty', id: number) {
    const where =
      entity === 'account'
        ? { $or: [{ account: id }, { toAccount: id }] }
        : { [entity]: id };
    return (await this.em.count(CashTransactionEntity, where)) > 0;
  }
}
