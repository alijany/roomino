import { EntityManager } from '@mikro-orm/postgresql';
import { FilterQuery } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';
import {
  CashFlowClass,
  CashFlowClassLabels,
  CashKind,
} from '../cashbook.constants';
import { MonthlyReportDto } from '../dtos/cashbook.dto';
import { CashAccountEntity } from '../entities/cash-account.entity';
import { CashTransactionEntity } from '../entities/cash-transaction.entity';

const zeros = () => new Array<number>(12).fill(0);
const sum = (a: number[], b: number[]) => a.map((v, i) => v + b[i]);

interface Row {
  categoryId: number;
  code: string;
  name: string;
  groupName: string;
  months: number[];
  total: number;
}

@Injectable()
export class CashbookReportService {
  constructor(private readonly em: EntityManager) {}

  /**
   * The year laid out month by month: for each of the three cash-flow sections,
   * what came in and went out per category, with totals and the running cash.
   */
  async monthly(dto: MonthlyReportDto, canSeeUnofficial: boolean) {
    const base: FilterQuery<CashTransactionEntity> = {
      voided: false,
      kind: { $in: [CashKind.IN, CashKind.OUT] },
    };
    if (!canSeeUnofficial) base.official = true;
    else if (dto.official !== undefined) base.official = dto.official;
    if (dto.tagId) base.tags = { id: dto.tagId };

    const [rows, before, accounts] = await Promise.all([
      this.em.find(
        CashTransactionEntity,
        { ...base, periodYear: dto.year },
        { populate: ['category'] as never },
      ),
      this.em.find(CashTransactionEntity, {
        ...base,
        periodYear: { $lt: dto.year },
      }),
      this.em.find(CashAccountEntity, {}),
    ]);

    // category id → { in: row, out: row }
    const byCategory = new Map<
      number,
      Row & { flowClass: CashFlowClass; kind: CashKind }
    >();
    for (const tx of rows) {
      const category = tx.category;
      if (!category) continue;
      let row = byCategory.get(category.id);
      if (!row) {
        row = {
          categoryId: category.id,
          code: category.code,
          name: category.name,
          groupName: category.groupName,
          months: zeros(),
          total: 0,
          flowClass: category.flowClass,
          kind: tx.kind,
        };
        byCategory.set(category.id, row);
      }
      const amount = Number(tx.amount);
      row.months[tx.periodMonth - 1] += amount;
      row.total += amount;
    }

    const sections = [
      CashFlowClass.OPERATING,
      CashFlowClass.INVESTING,
      CashFlowClass.FINANCING,
    ].map((flowClass) => {
      const mine = [...byCategory.values()]
        .filter((r) => r.flowClass === flowClass)
        .sort((a, b) => a.code.localeCompare(b.code));
      const pick = (kind: CashKind) =>
        mine
          .filter((r) => r.kind === kind)
          .map(({ categoryId, code, name, groupName, months, total }) => ({
            categoryId,
            code,
            name,
            groupName,
            months,
            total,
          }));
      const inflows = pick(CashKind.IN);
      const outflows = pick(CashKind.OUT);
      const inTotal = inflows.reduce((acc, r) => sum(acc, r.months), zeros());
      const outTotal = outflows.reduce((acc, r) => sum(acc, r.months), zeros());
      return {
        flowClass,
        label: CashFlowClassLabels[flowClass],
        inflows,
        outflows,
        inTotal,
        outTotal,
        net: inTotal.map((v, i) => v - outTotal[i]),
      };
    });

    const inTotal = sections.reduce((acc, s) => sum(acc, s.inTotal), zeros());
    const outTotal = sections.reduce((acc, s) => sum(acc, s.outTotal), zeros());
    const net = inTotal.map((v, i) => v - outTotal[i]);

    const openingCash =
      accounts.reduce((acc, a) => acc + Number(a.openingBalance), 0) +
      before.reduce(
        (acc, tx) =>
          acc + (tx.kind === CashKind.IN ? 1 : -1) * Number(tx.amount),
        0,
      );
    let running = openingCash;
    const closing = net.map((value) => (running += value));

    return {
      year: dto.year,
      sections,
      inTotal,
      outTotal,
      net,
      openingCash,
      closing,
    };
  }
}
