import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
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
import { CashbookAttachmentService } from '../../cashbook/services/cashbook-attachment.service';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { NormalizeNumbersPipe } from '../../libs/utils/pipe.normalizeNumbers';
import { UserEntity } from '../../user/user.entity';
import {
  ListPaymentRequestsDto,
  PaymentRequestDto,
} from '../dtos/payment-request.dto';
import { PaymentRequestEntity } from '../entities/payment-request.entity';
import { FinanceAttachmentService } from '../services/finance-attachment.service';
import { PaymentRequestService } from '../services/payment-request.service';
import { toRequestView } from '../utils/finance-view.util';

/**
 * Anyone's own payment requests. Paying them and the ledger stay with Finance:
 * the requester sees the proof of payment — date, amount, who and which account
 * it went to, their ID number, tracking number, description and receipt — not
 * the company's account, the category, tags or whether it was official.
 */
@Controller('finance/my-requests')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class MyPaymentRequestController {
  constructor(
    private readonly requests: PaymentRequestService,
    private readonly attachments: FinanceAttachmentService,
    private readonly receipts: CashbookAttachmentService,
  ) {}

  @Get()
  async list(
    @Query() query: ListPaymentRequestsDto,
    @CurrentUser() user: UserEntity,
  ) {
    const { items, meta } = await this.requests.list(
      { ...query, requesterId: user.id },
      // Not what the same person entered in Finance's panel.
      { selfService: true },
    );
    return { items: await this.views(items), meta };
  }

  @Get(':id')
  async detail(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    return this.view(await this.ownOrFail(id, user));
  }

  @Post()
  async create(
    @Body(NormalizeNumbersPipe) dto: PaymentRequestDto,
    @CurrentUser() user: UserEntity,
  ) {
    return this.view(await this.requests.createRequest(user, dto, true));
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body(NormalizeNumbersPipe) dto: PaymentRequestDto,
    @CurrentUser() user: UserEntity,
  ) {
    await this.ownOrFail(id, user);
    return this.view(await this.requests.updateRequest(id, dto));
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: UserEntity,
  ) {
    await this.ownOrFail(id, user);
    await this.requests.removeRequest(id);
    return { success: true };
  }

  @Post(':id/attachments')
  @UseInterceptors(FileInterceptor('file'))
  async addAttachment(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: UserEntity,
  ) {
    await this.ownOrFail(id, user);
    await this.requests.assertCanAttach(id);
    const attachment = await this.attachments.upload(id, file, user.id);

    return { id: attachment.id };
  }

  @Delete('attachments/:attachmentId')
  async removeAttachment(
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @CurrentUser() user: UserEntity,
  ) {
    const attachment = await this.attachments.getOrFail(attachmentId);
    await this.ownOrFail(attachment.request.id, user);
    await this.requests.assertCanAttach(attachment.request.id);
    await this.attachments.removeAttachment(attachmentId);

    return { success: true };
  }

  /** Someone else's request answers as if it did not exist. */
  private async ownOrFail(id: number, user: UserEntity) {
    const request = await this.requests.getOrFail(id);
    if (request.requester.id !== user.id || !request.selfService) {
      throw new NotFoundException('درخواست پرداخت یافت نشد');
    }
    return request;
  }

  private async view(request: PaymentRequestEntity) {
    const [row] = await this.views([request]);
    return row;
  }

  private async views(requests: PaymentRequestEntity[]) {
    const paid = await this.requests.cashTransactionsFor(
      requests.map((r) => r.id),
    );
    const receipts = await this.receipts.filesFor(paid.map((t) => t.id));

    return Promise.all(
      requests.map(async (request) => ({
        ...toRequestView(request),
        transactions: paid
          .filter((t) => t.paymentRequest.id === request.id)
          .map((t) => ({
            id: t.id,
            date: t.date,
            amount: Number(t.amount),
            account: null,
            category: null,
            counterparty: t.counterparty?.name ?? t.payeeName ?? null,
            accountNumber: t.accountNumber ?? null,
            reference: t.reference ?? null,
            nationalId: t.nationalId ?? null,
            description: t.description ?? null,
            createdBy: null,
            files: receipts
              .filter((f) => f.transactionId === t.id)
              .map(({ id, url, mimeType }) => ({ id, url, mimeType })),
          })),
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
