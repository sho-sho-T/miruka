import { addMonths, isMonthClosed } from "./calendar";
import type { MonthEndBalanceDto, MonthSummaryDto, PeriodSummaryDto } from "./dto";

function monthIndex(ym: string): number {
  return Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7));
}

/** from から to まで（両端を含む）の月数。from が to より後なら 0 */
export function monthsBetween(from: string, to: string): number {
  return Math.max(0, monthIndex(to) - monthIndex(from) + 1);
}

/** from から to までの月（古い順） */
export function monthsOf(from: string, to: string): string[] {
  return Array.from({ length: monthsBetween(from, to) }, (_, i) => addMonths(from, i));
}

function sumOf(values: readonly number[]): number | null {
  return values.length > 0 ? values.reduce((t, v) => t + v, 0) : null;
}

function averageOf(values: readonly number[]): number | null {
  const total = sumOf(values);
  return total === null ? null : Math.round(total / values.length);
}

function present(values: readonly (number | null)[]): number[] {
  return values.filter((v): v is number => v !== null);
}

/**
 * 期間のまとめを算出する。
 *
 * - 合計は記録がある月だけを足す（未入力の月を 0 円として扱わない）
 * - 月平均は終わった月だけで計算する
 * - 資産の増減は、期間の初めの月末（期間の前月末。無ければ期間内でいちばん古い月末）と、いちばん新しい月末の合計で比べる。
 *   前月末の合計は「最初の月末の合計 − 前月末からの増減」で求める
 */
export function summarizePeriod(input: {
  readonly months: readonly MonthSummaryDto[];
  readonly monthEnds: readonly MonthEndBalanceDto[];
  readonly today: string;
}): PeriodSummaryDto {
  const months = input.months;
  const closed = months.filter((m) => isMonthClosed(m.month, input.today));
  const incomes = present(months.map((m) => m.income));
  const expenses = present(months.map((m) => m.expense));
  const balances = present(months.map((m) => m.balance));

  const withTotal = input.monthEnds.filter((m) => m.total !== null);
  const first = withTotal[0];
  const last = withTotal.at(-1);
  let assets: PeriodSummaryDto["assets"] = null;
  if (first && last) {
    const start =
      first.change !== null
        ? { month: addMonths(first.month, -1), total: first.total! - first.change }
        : { month: first.month, total: first.total! };
    if (start.month !== last.month) {
      assets = {
        startMonth: start.month,
        startTotal: start.total,
        endMonth: last.month,
        endTotal: last.total!,
        change: last.total! - start.total,
      };
    }
  }

  return {
    fromMonth: months[0]?.month ?? "",
    toMonth: months.at(-1)?.month ?? "",
    monthCount: months.length,
    incomeTotal: sumOf(incomes),
    incomeMonths: incomes.length,
    expenseTotal: sumOf(expenses),
    expenseMonths: expenses.length,
    balanceTotal: sumOf(balances),
    balanceMonths: balances.length,
    averageIncome: averageOf(present(closed.map((m) => m.income))),
    averageExpense: averageOf(present(closed.map((m) => m.expense))),
    assets,
  };
}
