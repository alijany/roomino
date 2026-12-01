import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { StaffGuard } from '../../auth/guards/staff.guard';
import { NormalizeNumbersPipe } from '../../libs/utils/pipe.normalizeNumbers';
import { Role } from '../../roles/roles.constants';
import { UserEntity } from '../../user/user.entity';
import {
  CreateCashAccountDto,
  CreateCashCategoryDto,
  CreateCashCounterpartyDto,
  CreateCashTagDto,
  CreateCashTransactionDto,
  DailyBalancesDto,
  ImportCashDto,
  ListCashTransactionsDto,
  MonthlyReportDto,
  ReconcileAccountDto,
  UpdateCashAccountDto,
  UpdateCashCategoryDto,
  UpdateCashCounterpartyDto,
  UpdateCashTagDto,
  VoidCashTransactionDto,
} from '../dtos/cashbook.dto';
import { CashbookAccountService } from '../services/cashbook-account.service';
import { CashbookImportService } from '../services/cashbook-import.service';
import { CashbookLookupService } from '../services/cashbook-lookup.service';
import { CashbookReportService } from '../services/cashbook-report.service';
import { CashbookTransactionService } from '../services/cashbook-transaction.service';

/**
 * «حسابداری نقدی». Open to finance and admins; entries marked غیررسمی are
 * visible only to admins and the senior finance expert, enforced here and not
 * just hidden in the UI.
 */
const canSeeUnofficial = (user: UserEntity) => {
  const roles = user.roles.getItems().map((r) => r.role);
  return roles.includes(Role.ADMIN) || roles.includes(Role.SENIOR_FINANCE);
};

@Controller('admin/cashbook')
@UseGuards(JwtAuthGuard, StaffGuard, RolesGuard)
@Roles(Role.FINANCE, Role.ADMIN)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CashbookController {
  constructor(
    private readonly lookups: CashbookLookupService,
    private readonly accounts: CashbookAccountService,
    private readonly transactions: CashbookTransactionService,
    private readonly reports: CashbookReportService,
    private readonly importer: CashbookImportService,
  ) {}

  // --- lookups ---------------------------------------------------------------

  @Get('meta')
  async meta(@CurrentUser() user: UserEntity) {
    return {
      ...(await this.lookups.meta(canSeeUnofficial(user))),
      canSeeUnofficial: canSeeUnofficial(user),
    };
  }

  @Post('accounts')
  createAccount(
    @Body(NormalizeNumbersPipe) dto: CreateCashAccountDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.lookups.createAccount(dto, canSeeUnofficial(user));
  }

  @Patch('accounts/:id')
  updateAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateCashAccountDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.lookups.updateAccount(id, dto, canSeeUnofficial(user));
  }

  @Post('categories')
  createCategory(@Body(NormalizeNumbersPipe) dto: CreateCashCategoryDto) {
    return this.lookups.createCategory(dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateCashCategoryDto,
  ) {
    return this.lookups.updateCategory(id, dto);
  }

  @Post('counterparties')
  createCounterparty(
    @Body(NormalizeNumbersPipe) dto: CreateCashCounterpartyDto,
  ) {
    return this.lookups.createCounterparty(dto);
  }

  @Patch('counterparties/:id')
  updateCounterparty(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateCashCounterpartyDto,
  ) {
    return this.lookups.updateCounterparty(id, dto);
  }

  @Post('tags')
  createTag(@Body(NormalizeNumbersPipe) dto: CreateCashTagDto) {
    return this.lookups.createTag(dto);
  }

  @Patch('tags/:id')
  updateTag(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateCashTagDto,
  ) {
    return this.lookups.updateTag(id, dto);
  }

  // --- transactions ----------------------------------------------------------

  @Get('transactions')
  list(@Query() dto: ListCashTransactionsDto, @CurrentUser() user: UserEntity) {
    return this.transactions.list(dto, canSeeUnofficial(user));
  }

  @Post('transactions')
  create(
    @Body(NormalizeNumbersPipe) dto: CreateCashTransactionDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.transactions.create(dto, user, canSeeUnofficial(user));
  }

  @Patch('transactions/:id')
  updateTransaction(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: CreateCashTransactionDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.transactions.update(id, dto, canSeeUnofficial(user));
  }

  @Post('transactions/:id/void')
  void(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: VoidCashTransactionDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.transactions.void(id, dto.reason, user, canSeeUnofficial(user));
  }

  @Get('balances')
  balances(@CurrentUser() user: UserEntity) {
    return this.transactions
      .balances(canSeeUnofficial(user))
      .then((items) => ({ items }));
  }

  // --- account monitoring ------------------------------------------------------

  @Get('accounts/:id/daily')
  daily(
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: DailyBalancesDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.accounts.daily(id, dto, canSeeUnofficial(user));
  }

  @Post('accounts/:id/reconciliations')
  reconcile(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: ReconcileAccountDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.accounts.reconcile(id, dto, user, canSeeUnofficial(user));
  }

  @Delete('accounts/:id/reconciliations/:checkId')
  removeCheck(
    @Param('id', ParseIntPipe) id: number,
    @Param('checkId', ParseIntPipe) checkId: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.accounts.removeCheck(id, checkId, canSeeUnofficial(user));
  }

  // --- reports & import ------------------------------------------------------

  @Get('reports/monthly')
  monthly(@Query() dto: MonthlyReportDto, @CurrentUser() user: UserEntity) {
    return this.reports.monthly(dto, canSeeUnofficial(user));
  }

  @Post('import')
  @Roles(Role.ADMIN, Role.SENIOR_FINANCE)
  import(@Body() dto: ImportCashDto, @CurrentUser() user: UserEntity) {
    return this.importer.run(dto, user);
  }
}
