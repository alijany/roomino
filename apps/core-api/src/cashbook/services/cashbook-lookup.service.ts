import { EntityManager } from '@mikro-orm/postgresql';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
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

    if ((await em.count(CashCategoryEntity)) === 0) {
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
        { orderBy: { name: 'ASC' } },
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
    const account = this.em.create(CashAccountEntity, { ...dto });
    await this.em.persistAndFlush(account);
    return account;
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

  async createCounterparty(dto: CreateCashCounterpartyDto) {
    const name = dto.name.trim();
    const existing = await this.em.findOne(CashCounterpartyEntity, { name });
    if (existing) return existing;
    const counterparty = this.em.create(CashCounterpartyEntity, {
      ...dto,
      name,
    });
    await this.em.persistAndFlush(counterparty);
    return counterparty;
  }

  async updateCounterparty(id: number, dto: UpdateCashCounterpartyDto) {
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
    this.em.assign(tag, dto);
    await this.em.flush();
    return tag;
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
