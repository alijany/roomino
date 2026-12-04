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
  CreateRecurringExpenseDto,
  CreateRecurringRequestDto,
  ListRecurringDto,
  UpdateRecurringExpenseDto,
} from '../dtos/recurring-expense.dto';
import { RecurringExpenseService } from '../services/recurring-expense.service';
import { toRecurringView } from '../utils/finance-view.util';

/**
 * هزینه‌های دوره‌ای — subscriptions, bills and contracts that come round again.
 *
 * Finance and admin only: these schedules commit the company to future spend,
 * and the amounts on them are the run-rate.
 */
@Controller('admin/finance/recurring')
@UseGuards(JwtAuthGuard, StaffGuard, RolesGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class RecurringExpenseController {
  constructor(private readonly recurring: RecurringExpenseService) {}

  @Get()
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async list(@Query() query: ListRecurringDto) {
    const { items, meta } = await this.recurring.listPaginated(query);
    const pending = await this.recurring.pendingRequests(
      items.map((i) => i.id),
    );
    return {
      items: items.map((item) => toRecurringView(item, pending.get(item.id))),
      meta,
    };
  }

  @Get('owners')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async owners(@Query('text') text?: string) {
    const people = await this.recurring.owners(text);
    return {
      items: people.map((user) => ({
        id: user.id,
        name: user.name,
        profilePicture: user.profilePicture ?? null,
        personnelCode: null,
        jobTitle: null,
      })),
    };
  }

  /** For the menu badge. */
  @Get('due-count')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async dueCount() {
    return { count: await this.recurring.dueCount() };
  }

  /** What has been paid for it, and what is still in the queue. */
  @Get(':id/requests')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  history(@Param('id', ParseIntPipe) id: number) {
    return this.recurring.history(id);
  }

  @Get(':id')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async detail(@Param('id', ParseIntPipe) id: number) {
    return this.view(id);
  }

  @Post()
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async create(
    @Body(NormalizeNumbersPipe) dto: CreateRecurringExpenseDto,
    @CurrentUser() user: UserEntity,
  ) {
    const schedule = await this.recurring.createSchedule(dto, user.id);
    return toRecurringView(await this.recurring.getOrFail(schedule.id));
  }

  /** Finance and admin only: it lands in their payables to be paid. */
  @Post(':id/request')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN)
  async createRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateRecurringRequestDto,
  ) {
    return this.recurring.createRequestNow(id, dto.coversCycle);
  }

  @Patch(':id')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateRecurringExpenseDto,
  ) {
    await this.recurring.updateSchedule(id, dto);
    return this.view(id);
  }

  @Delete(':id')
  @Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN, Role.PERSONNEL)
  async remove(@Param('id', ParseIntPipe) id: number) {
    const { deactivated } = await this.recurring.removeSchedule(id);
    return { success: true, deactivated };
  }

  /**
   * Runs the daily cycle immediately. Exposed so the scheduled job can be
   * exercised without waiting until 09:00 — admin only, since it sends real
   * notifications.
   */
  @Post('run-daily-cycle')
  @Roles(Role.ADMIN, Role.SENIOR_FINANCE, Role.PERSONNEL)
  runDailyCycle() {
    return this.recurring.runDailyCycle();
  }

  private async view(id: number) {
    const schedule = await this.recurring.getOrFail(id);
    const pending = await this.recurring.pendingRequests([id]);
    return toRecurringView(schedule, pending.get(id));
  }
}
