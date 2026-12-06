import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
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
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RecurringAccessService } from '../../cashbook/services/recurring-access.service';
import { NormalizeNumbersPipe } from '../../libs/utils/pipe.normalizeNumbers';
import { UserEntity } from '../../user/user.entity';
import {
  CreateRecurringExpenseDto,
  ListRecurringDto,
  UpdateRecurringExpenseDto,
} from '../dtos/recurring-expense.dto';
import { RecurringExpenseService } from '../services/recurring-expense.service';
import { toRecurringView } from '../utils/finance-view.util';

/**
 * هزینه‌های دوره‌ای from a person's own panel: for whoever was given that
 * access in the cash ledger's settings. They register and look after their
 * own; paying them stays with Finance.
 */
@Controller('finance/my-recurring')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class MyRecurringExpenseController {
  constructor(
    private readonly recurring: RecurringExpenseService,
    private readonly access: RecurringAccessService,
  ) {}

  /** For the menu: says whether to show the link, and is open to anyone. */
  @Get('access')
  async hasAccess(@CurrentUser() user: UserEntity) {
    return { granted: await this.access.has(user.id) };
  }

  @Get()
  async list(
    @Query() query: ListRecurringDto,
    @CurrentUser() user: UserEntity,
  ) {
    await this.access.assertGranted(user.id);
    const { items, meta } = await this.recurring.listPaginated({
      page: query.page,
      limit: query.limit,
      text: query.text,
      state: query.state ?? 'all',
      ownerId: user.id,
    });
    const pending = await this.recurring.pendingRequests(
      items.map((item) => item.id),
    );
    return {
      items: items.map((item) => toRecurringView(item, pending.get(item.id))),
      meta,
    };
  }

  @Post()
  async create(
    @Body(NormalizeNumbersPipe) dto: CreateRecurringExpenseDto,
    @CurrentUser() user: UserEntity,
  ) {
    await this.access.assertGranted(user.id);
    const schedule = await this.recurring.createSchedule(
      { ...dto, ownerId: user.id },
      user.id,
    );
    return toRecurringView(await this.recurring.getOrFail(schedule.id));
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: UpdateRecurringExpenseDto,
    @CurrentUser() user: UserEntity,
  ) {
    await this.ownOrFail(id, user);
    // Who it belongs to is not theirs to change.
    await this.recurring.updateSchedule(id, { ...dto, ownerId: undefined });
    return toRecurringView(await this.recurring.getOrFail(id));
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    await this.ownOrFail(id, user);
    const { deactivated } = await this.recurring.removeSchedule(id);
    return { success: true, deactivated };
  }

  private async ownOrFail(id: number, user: UserEntity) {
    await this.access.assertGranted(user.id);
    const schedule = await this.recurring.getOrFail(id);
    if (schedule.owner.id !== user.id) {
      throw new ForbiddenException('این هزینه دوره‌ای متعلق به شما نیست');
    }
    return schedule;
  }
}
