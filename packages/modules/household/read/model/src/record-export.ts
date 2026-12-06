import {
  datesOfMonth,
  monthsOf,
  summarizePeriod,
  type AccountDto,
  type BalancePointDto,
  type CategoryDto,
  type RecordExportCategoryDto,
  type RecordExportDto,
} from "@contracts/household-public";

import { computeMonthEndBalances } from "./balances";
import { buildCategoryTrend, summarizeMonth } from "./month-summary";

/** 期間の記録の書き出しの材料 */
export interface RecordExportMaterial {
  readonly fromMonth: string;
  readonly toMonth: string;
  readonly today: string;
  readonly categories: readonly CategoryDto[];
  readonly accounts: readonly AccountDto[];
  /** 期間内の日別支出 */
  readonly dailyExpenses: readonly { readonly date: string; readonly amount: number }[];
  readonly categoryExpenses: readonly {
    readonly month: string;
    readonly categoryId: string;
    readonly amount: number;
  }[];
  readonly incomes: readonly { readonly month: string; readonly amount: number }[];
  readonly memos: readonly { readonly month: string; readonly body: string }[];
  readonly balances: readonly BalancePointDto[];
}

function sum(values: readonly number[]): number {
  return values.reduce((t, v) => t + v, 0);
}

/**
 * AI に渡すための、期間の記録をまとめる。数値はすべてここで計算し、AI には計算させない。
 *
 * - 記録した人の名前は含めない。口座は名前ではなく種類（メイン / 貯蓄）だけを渡す
 * - 未入力は null のまま渡し、0 円と区別する
 * - 日別支出は今日までの全日を並べる（未来の日は含めない）
 */
export function buildRecordExport(material: RecordExportMaterial): RecordExportDto {
  const { today } = material;
  const months = monthsOf(material.fromMonth, material.toMonth);
  const dailyByDate = new Map(material.dailyExpenses.map((d) => [d.date, d.amount]));
  const incomeByMonth = new Map(material.incomes.map((i) => [i.month, i.amount]));
  const memoByMonth = new Map(material.memos.map((m) => [m.month, m.body]));
  const accounts = material.accounts.toSorted((a, b) => a.sortOrder - b.sortOrder);
  const kindOf = new Map(accounts.map((a) => [a.id, a.kind]));

  const trend = buildCategoryTrend({
    months,
    categories: material.categories,
    expenses: material.categoryExpenses,
  });
  const monthEnds = computeMonthEndBalances({ months, accounts, records: material.balances });

  const summaries = months.map((month) => {
    const days = datesOfMonth(month).filter((date) => dailyByDate.has(date));
    return summarizeMonth({
      month,
      today,
      income: incomeByMonth.get(month) ?? null,
      daily: {
        total: sum(days.map((date) => dailyByDate.get(date)!)),
        enteredDays: days.length,
      },
      categoryAmounts: material.categoryExpenses.filter((c) => c.month === month),
      categories: material.categories,
    });
  });

  const categoryGrandTotal = sum(
    trend.flatMap((c) => c.amounts.filter((a): a is number => a !== null)),
  );
  const categories: RecordExportCategoryDto[] = trend.map((c) => {
    const entered = c.amounts.filter((a): a is number => a !== null);
    const total = entered.length > 0 ? sum(entered) : null;
    return {
      name: c.name,
      isActive: c.isActive,
      total,
      average: total === null ? null : Math.round(total / entered.length),
      share: total !== null && categoryGrandTotal > 0 ? total / categoryGrandTotal : null,
      enteredMonths: entered.length,
    };
  });

  return {
    fromMonth: material.fromMonth,
    toMonth: material.toMonth,
    today,
    summary: summarizePeriod({ months: summaries, monthEnds, today }),
    accountKinds: accounts.map((a) => a.kind),
    categories,
    months: months.map((month, index) => {
      const monthEnd = monthEnds[index]!;
      return {
        summary: summaries[index]!,
        days: datesOfMonth(month)
          .filter((date) => date <= today)
          .map((date) => ({ date, amount: dailyByDate.get(date) ?? null })),
        categoryAmounts: trend.map((c) => c.amounts[index] ?? null),
        monthEnd: {
          balances: monthEnd.balances.map((b) => ({
            kind: kindOf.get(b.accountId)!,
            amount: b.amount,
          })),
          total: monthEnd.total,
          change: monthEnd.change,
        },
        memo: memoByMonth.get(month)?.trim() || null,
      };
    }),
  };
}
