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
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { Response } from 'express';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { StaffGuard } from '../../auth/guards/staff.guard';
import { NormalizeNumbersPipe } from '../../libs/utils/pipe.normalizeNumbers';
import { Role } from '../../roles/roles.constants';
import { UserEntity } from '../../user/user.entity';
import {
  ApplyAdvanceDto,
  GeneratePayrollDto,
  InsurancePaymentDto,
  ReopenPayrollDto,
  SettlePayrollDto,
  UnsettlePayrollDto,
  UpdatePayrollLineDto,
} from '../dtos/payroll-line.dto';
import { PayrollService } from '../services/payroll.service';
import { bankWorkbook } from '../utils/payroll-bank.util';
import { insuranceWorkbook } from '../utils/payroll-insurance.util';

/** Who can look at payroll; changing it stays with the admin. */
const PAYROLL_ROLES = [
  Role.ADMIN,
  Role.CEO,
  Role.FINANCE_MANAGER,
  Role.PERSONNEL,
];

/**
 * Monthly payroll. Admin-only. A month is its lines: `generate` adds a draft
 * for everyone who works in it, `PATCH lines/:id` enters a person's inputs,
 * `recalculate` follows changes elsewhere, and `finalize` freezes the month
 * (or `lines/:id/finalize` just one person's line).
 */
@Controller('admin/finance/payroll')
@UseGuards(JwtAuthGuard, StaffGuard, RolesGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}

  @Get(':period')
  @Roles(...PAYROLL_ROLES)
  view(@Param('period', ParseIntPipe) period: number) {
    return this.payroll.view(period);
  }

  /** The month's bank transfers, as rows. */
  @Get(':period/bank')
  @Roles(...PAYROLL_ROLES)
  bank(
    @Param('period', ParseIntPipe) period: number,
    @Query('lineId') lineId?: string,
  ) {
    return this.payroll.bank(period, lineId ? Number(lineId) : undefined);
  }

  /** The same, as an Excel file; `rows` limits it to chosen transfers (`lineId:kind`, comma-separated). */
  @Get(':period/bank/xlsx')
  @Roles(...PAYROLL_ROLES)
  async bankXlsx(
    @Param('period', ParseIntPipe) period: number,
    @Res() res: Response,
    @Query('lineId') lineId?: string,
    @Query('rows') chosen?: string,
  ) {
    const all = (
      await this.payroll.bank(period, lineId ? Number(lineId) : undefined)
    ).rows;
    // `rows=12:salary,12:extras,15:salary` keeps just those transfers.
    const keep = chosen ? new Set(chosen.split(',')) : null;
    const rows = (
      keep ? all.filter((r) => keep.has(`${r.lineId}:${r.kind}`)) : all
    ).map((r, i) => ({ ...r, no: i + 1 }));
    const file = await bankWorkbook(period, rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="payroll-${period}-bank.xlsx"`,
    );
    res.send(file);
  }

  /** The month's social-insurance list. */
  @Get(':period/insurance')
  @Roles(...PAYROLL_ROLES)
  insurance(@Param('period', ParseIntPipe) period: number) {
    return this.payroll.insurance(period);
  }

  /** The same, as an Excel file; `lines` (ids, comma-separated) limits it to chosen people. */
  @Get(':period/insurance/xlsx')
  @Roles(...PAYROLL_ROLES)
  async insuranceXlsx(
    @Param('period', ParseIntPipe) period: number,
    @Res() res: Response,
    @Query('lines') chosen?: string,
  ) {
    const all = (await this.payroll.insurance(period)).rows;
    const keep = chosen ? new Set(chosen.split(',').map(Number)) : null;
    const rows = (keep ? all.filter((r) => keep.has(r.lineId)) : all).map(
      (r, i) => ({ ...r, no: i + 1 }),
    );
    const file = await insuranceWorkbook(period, rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="payroll-${period}-insurance.xlsx"`,
    );
    res.send(file);
  }

  @Post(':period/insurance/payment')
  @Roles(...PAYROLL_ROLES)
  insurancePayment(
    @Param('period', ParseIntPipe) period: number,
    @Body() dto: InsurancePaymentDto,
  ) {
    return this.payroll.setInsurancePayment(period, dto);
  }

  @Post(':period/settle')
  @Roles(...PAYROLL_ROLES)
  settleMonth(
    @Param('period', ParseIntPipe) period: number,
    @Body() dto: SettlePayrollDto,
  ) {
    return this.payroll.settleMonth(period, dto);
  }

  @Post('lines/:id/settle')
  @Roles(...PAYROLL_ROLES)
  settleLine(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SettlePayrollDto,
  ) {
    return this.payroll.settleLine(id, dto);
  }

  @Post('lines/:id/unsettle')
  @Roles(...PAYROLL_ROLES)
  unsettleLine(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UnsettlePayrollDto,
  ) {
    return this.payroll.unsettleLine(id, dto);
  }

  @Post(':period/generate')
  @Roles(...PAYROLL_ROLES)
  generate(
    @Param('period', ParseIntPipe) period: number,
    @Body() dto: GeneratePayrollDto,
  ) {
    return this.payroll.generate(period, dto.userIds);
  }

  /** Who «generate» can make a line for. */
  @Get(':period/candidates')
  @Roles(...PAYROLL_ROLES)
  candidates(@Param('period', ParseIntPipe) period: number) {
    return this.payroll.candidates(period);
  }

  @Post(':period/recalculate')
  @Roles(...PAYROLL_ROLES)
  recalculate(@Param('period', ParseIntPipe) period: number) {
    return this.payroll.recalculate(period);
  }

  @Post(':period/finalize')
  @Roles(...PAYROLL_ROLES)
  finalize(@Param('period', ParseIntPipe) period: number) {
    return this.payroll.finalize(period);
  }

  /** Open every final line of the month again, with a reason. */
  @Post(':period/reopen')
  @Roles(...PAYROLL_ROLES)
  reopenMonth(
    @Param('period', ParseIntPipe) period: number,
    @Body() dto: ReopenPayrollDto,
    @CurrentUser() admin: UserEntity,
  ) {
    return this.payroll.reopenMonth(period, dto.reason, admin.name ?? null);
  }

  /** Open one final line again, with a reason. */
  @Post('lines/:id/reopen')
  @Roles(...PAYROLL_ROLES)
  reopenLine(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenPayrollDto,
    @CurrentUser() admin: UserEntity,
  ) {
    return this.payroll.reopenLine(id, dto.reason, admin.name ?? null);
  }

  @Patch('lines/:id')
  @Roles(...PAYROLL_ROLES)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdatePayrollLineDto,
  ) {
    return this.payroll.updateLine(id, dto);
  }

  /** One line with the person's identity, for the payslip. */
  @Get('lines/:id')
  @Roles(...PAYROLL_ROLES)
  payslip(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.payslip(id);
  }

  /** Finalise one person's line only. */
  @Post('lines/:id/finalize')
  @Roles(...PAYROLL_ROLES)
  finalizeLine(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.finalizeLine(id);
  }

  /** A person's approved advances: still owed, and those already taken off this line. */
  @Get('lines/:id/advances')
  @Roles(...PAYROLL_ROLES)
  advances(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.advances(id);
  }

  @Post('lines/:id/advances/:requestId/apply')
  @Roles(...PAYROLL_ROLES)
  applyAdvance(
    @Param('id', ParseIntPipe) id: number,
    @Param('requestId', ParseIntPipe) requestId: number,
    @Body(NormalizeNumbersPipe) dto: ApplyAdvanceDto,
  ) {
    return this.payroll.applyAdvance(id, requestId, dto.amount);
  }

  @Post('lines/:id/advances/:requestId/unapply')
  @Roles(...PAYROLL_ROLES)
  unapplyAdvance(
    @Param('id', ParseIntPipe) id: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.payroll.unapplyAdvance(id, requestId);
  }

  @Delete('lines/:id')
  @Roles(...PAYROLL_ROLES)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.payroll.removeLine(id);
  }
}
