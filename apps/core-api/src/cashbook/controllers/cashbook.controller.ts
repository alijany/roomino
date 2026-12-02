import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Put,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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
  ReorderCashAccountsDto,
  UpdateCashCategoryDto,
  UpdateCashCounterpartyDto,
  UpdateCashTagDto,
  VoidCashTransactionDto,
} from '../dtos/cashbook.dto';
import { CashbookAttachmentService } from '../services/cashbook-attachment.service';
import { CashbookAccountService } from '../services/cashbook-account.service';
import { CashbookImportService } from '../services/cashbook-import.service';
import { CashbookLookupService } from '../services/cashbook-lookup.service';
import { CashbookReportService } from '../services/cashbook-report.service';
import { CashbookTasminoService } from '../services/cashbook-tasmino.service';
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
    private readonly attachments: CashbookAttachmentService,
    private readonly tasmino: CashbookTasminoService,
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

  @Put('accounts/order')
  reorderAccounts(
    @Body() dto: ReorderCashAccountsDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.lookups.reorderAccounts(dto.ids, canSeeUnofficial(user));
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
    @CurrentUser() user: UserEntity,
  ) {
    return this.lookups.createCounterparty(dto, canSeeUnofficial(user));
  }

  @Patch('counterparties/:id')
  updateCounterparty(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateCashCounterpartyDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.lookups.updateCounterparty(id, dto, canSeeUnofficial(user));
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

  /** The Tasmino panel's payments export. `dryRun=false` writes; anything else only previews. */
  @Post('import/tasmino')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  importTasmino(
    @UploadedFile() file: Express.Multer.File,
    @Query('dryRun') dryRun: string | undefined,
    @CurrentUser() user: UserEntity,
  ) {
    return this.tasmino.run(
      file,
      dryRun !== 'false',
      user,
      canSeeUnofficial(user),
    );
  }

  @Get('transactions/:id/lines')
  lines(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.transactions.lines(id, canSeeUnofficial(user));
  }

  @Get('transactions/:id/attachments')
  attachmentList(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.attachments.list(id, canSeeUnofficial(user));
  }

  @Post('transactions/:id/attachments')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  attachmentAdd(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: UserEntity,
  ) {
    return this.attachments.upload(id, file, user, canSeeUnofficial(user));
  }

  @Delete('transactions/:id/attachments/:attachmentId')
  attachmentRemove(
    @Param('id', ParseIntPipe) id: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.attachments.remove(id, attachmentId, canSeeUnofficial(user));
  }
}
