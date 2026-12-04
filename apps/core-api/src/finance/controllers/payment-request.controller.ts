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
import { NormalizeNumbersPipe } from '../../libs/utils/pipe.normalizeNumbers';
import { Role } from '../../roles/roles.constants';
import { UserEntity } from '../../user/user.entity';
import {
  LinkCashTransactionDto,
  ListPaymentRequestsDto,
  PaymentRequestDto,
} from '../dtos/payment-request.dto';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { FinanceAttachmentService } from '../services/finance-attachment.service';
import { FinanceNotificationService } from '../services/finance-notification.service';
import { PaymentRequestService } from '../services/payment-request.service';
import { toRequestView } from '../utils/finance-view.util';

/** درخواست‌های پرداختنی — raised and paid by management and Finance. */
@Controller('finance/requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.FINANCE, Role.FINANCE_MANAGER, Role.ADMIN)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class PaymentRequestController {
  constructor(
    private readonly requests: PaymentRequestService,
    private readonly attachments: FinanceAttachmentService,
    private readonly notifications: FinanceNotificationService,
  ) {}

  @Get()
  async list(
    @Query() query: ListPaymentRequestsDto,
    @CurrentUser() user: UserEntity,
  ) {
    const { items, meta } = await this.requests.list(query);
    return { items: await this.views(items, user), meta };
  }

  @Get('requesters')
  async requesters(@Query('text') text?: string) {
    const people = await this.requests.requesters(text);

    return {
      items: people.map((u) => ({
        id: u.id,
        name: u.name,
        personnelCode: null,
        jobTitle: null,
        profilePicture: u.profilePicture ?? null,
      })),
    };
  }

  @Get('ready-count')
  async readyCount() {
    return { count: await this.requests.countReady() };
  }

  @Get(':id')
  async detail(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.view(await this.requests.getOrFail(id), user);
  }

  @Post()
  async create(
    @Body(NormalizeNumbersPipe) dto: PaymentRequestDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.view(await this.requests.createRequest(user, dto), user);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: PaymentRequestDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.view(await this.requests.updateRequest(id, dto), user);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.requests.removeRequest(id);
    return { success: true };
  }

  @Post(':id/transactions')
  async linkTransaction(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkCashTransactionDto,
    @CurrentUser() user: UserEntity,
  ) {
    const request = await this.requests.linkCashTransaction(
      id,
      dto.cashTransactionId,
      dto.settles,
    );
    // Linking is only possible while unpaid, so this is said once.
    if (dto.settles) {
      await this.notifications.notifyPaid(
        request,
        await this.requests.cashTransactionsFor([id]),
      );
    }
    return this.view(request, user);
  }

  @Post(':id/attachments')
  @UseInterceptors(FileInterceptor('file'))
  async addAttachment(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: UserEntity,
  ) {
    await this.requests.assertCanAttach(id);
    const attachment = await this.attachments.upload(id, file, user.id);

    return { id: attachment.id };
  }

  @Delete('attachments/:attachmentId')
  async removeAttachment(
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
  ) {
    const attachment = await this.attachments.getOrFail(attachmentId);
    await this.requests.assertCanAttach(attachment.request.id);
    await this.attachments.removeAttachment(attachmentId);

    return { success: true };
  }

  private async view(request: PaymentRequestEntity, user: UserEntity) {
    const [row] = await this.views([request], user);
    return row;
  }

  /** The list shows the pictures themselves, so it carries their links. */
  private async views(requests: PaymentRequestEntity[], user: UserEntity) {
    const paid = await this.requests.cashTransactionsFor(
      requests.map((r) => r.id),
    );

    return Promise.all(
      requests.map(async (request) => ({
        ...toRequestView(request),
        transactions: paid
          .filter((t) => t.paymentRequest.id === request.id)
          .map((t) => {
            // The ledger's own rule: the finance roles see all of it.
            const open =
              this.requests.hasRole(user, Role.ADMIN) ||
              this.requests.hasRole(user, Role.FINANCE) ||
              this.requests.hasRole(user, Role.FINANCE_MANAGER);
            return {
              id: t.id,
              date: t.date,
              amount: Number(t.amount),
              account: open ? t.account.name : null,
              category: open ? t.category?.name ?? null : null,
              counterparty: open
                ? t.counterparty?.name ?? t.payeeName ?? null
                : null,
              reference: open ? t.reference ?? null : null,
              createdBy: t.createdBy?.name ?? null,
            };
          }),
        files: await Promise.all(
          request.attachments.getItems().map(async (attachment) => ({
            id: attachment.id,
            url: await this.attachments.signedUrl(attachment),
            mimeType: attachment.mimeType,
          })),
        ),
      })),
    );
  }
}
