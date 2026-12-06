import { addMonths, isMonthClosed } from "./calendar";
import type { AssetTrendDto, MonthEndBalanceDto, MonthSummaryDto, PeriodSummaryDto } from "./dto";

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

/** 中央値（偶数個のときは中央2つの平均を円に丸める）。外れ値（大きな買い物や臨時の入金の月）に引っ張られない */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

/** 「いつもの月」（中央値）を出すのに必要な月数 */
const MIN_TYPICAL_MONTHS = 3;

function typicalOf(values: readonly number[]): number | null {
  return values.length >= MIN_TYPICAL_MONTHS ? median(values) : null;
}

function present(values: readonly (number | null)[]): number[] {
  return values.filter((v): v is number => v !== null);
}

/**
 * 期間のまとめを算出する。
 *
 * - 合計は記録がある月だけを足す（未入力の月を 0 円として扱わない）
 * - 月平均と「いつもの月」（中央値）は終わった月だけで計算し、何か月分かを一緒に返す。
 *   平均は臨時の入金や一時的な大きな支出に引っ張られるので、中央値を並べて見られるようにする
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
  const closedIncomes = present(closed.map((m) => m.income));
  const closedExpenses = present(closed.map((m) => m.expense));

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
        months: monthsBetween(start.month, last.month) - 1,
        changePerMonth: Math.round(
          (last.total! - start.total) / (monthsBetween(start.month, last.month) - 1),
        ),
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
    averageIncome: averageOf(closedIncomes),
    averageIncomeMonths: closedIncomes.length,
    typicalIncome: typicalOf(closedIncomes),
    averageExpense: averageOf(closedExpenses),
    averageExpenseMonths: closedExpenses.length,
    typicalExpense: typicalOf(closedExpenses),
    assets,
  };
}

/** 貯蓄の状況を見るための、共通資産の半年・1年の増減を出すのにさかのぼる月数（基準の月を含む） */
export const ASSET_TREND_MONTHS = 14;

/**
 * 共通資産の中長期の増減。貯蓄の状況は、単月ではなくこの推移で見る
 * （単月の増減はカードの引き落とし時期で振れるため）。
 *
 * 基準は、いちばん新しい月かその前月の、合計がそろっている月末（今月はまだ月末が来ていないため）。
 * そこから6か月前・12か月前の月末の合計と比べる。比べる月末がそろっていなければ null。
 * monthEnds は古い順で、最後が見ている月。
 */
export function assetTrend(monthEnds: readonly MonthEndBalanceDto[]): AssetTrendDto | null {
  const end = monthEnds
    .slice(-2)
    .toReversed()
    .find((m) => m.total !== null);
  if (!end) return null;
  const totalOf = new Map(monthEnds.map((m) => [m.month, m.total]));
  const since = (months: number) => {
    const startMonth = addMonths(end.month, -months);
    const startTotal = totalOf.get(startMonth) ?? null;
    if (startTotal === null) return null;
    const change = end.total! - startTotal;
    return { startMonth, startTotal, change, changePerMonth: Math.round(change / months) };
  };
  return { endMonth: end.month, endTotal: end.total!, halfYear: since(6), year: since(12) };
}
