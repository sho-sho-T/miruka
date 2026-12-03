import {
  daysInMonth,
  expectedDaysInMonth,
  isMonthClosed,
  type CategoryBreakdownItemDto,
  type CategoryTrendDto,
  type CategoryDto,
  type EntryStatus,
  type MonthSummaryDto,
} from "@contracts/household-public";

/** 1か月分の集計の材料 */
export interface MonthFacts {
  readonly month: string;
  readonly today: string;
  /** 共通口座への入金合計。未入力なら null */
  readonly income: number | null;
  /** 入力済みの日別支出の合計と入力日数 */
  readonly daily: { readonly total: number; readonly enteredDays: number };
  /** その月に入力済みのカテゴリ別支出 */
  readonly categoryAmounts: readonly { readonly categoryId: string; readonly amount: number }[];
  readonly categories: readonly Pick<CategoryDto, "id" | "isActive">[];
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * 月次サマリを算出する。
 *
 * - 月間支出合計は日別支出の合計を基準とする（カテゴリ別支出とは合算しない）
 * - 未入力の日・カテゴリは 0 円として扱わない（件数で状態を表す）
 */
export function summarizeMonth(facts: MonthFacts): MonthSummaryDto {
  const expense = facts.daily.enteredDays > 0 ? facts.daily.total : null;
  const categoryTotal =
    facts.categoryAmounts.length > 0 ? sum(facts.categoryAmounts.map((c) => c.amount)) : null;
  const balance = facts.income !== null && expense !== null ? facts.income - expense : null;
  const difference = expense !== null && categoryTotal !== null ? expense - categoryTotal : null;

  const activeIds = new Set(facts.categories.filter((c) => c.isActive).map((c) => c.id));
  const enteredInactive = facts.categoryAmounts.filter((c) => !activeIds.has(c.categoryId)).length;
  const categoryExpectedCount = activeIds.size + enteredInactive;

  const days = daysInMonth(facts.month);
  const isClosed = isMonthClosed(facts.month, facts.today);
  const status = entryStatus({
    isClosed,
    dailyEnteredDays: facts.daily.enteredDays,
    daysInMonth: days,
    categoryEnteredCount: facts.categoryAmounts.length,
    categoryExpectedCount,
    difference,
  });

  return {
    month: facts.month,
    income: facts.income,
    expense,
    balance,
    daysInMonth: days,
    dailyEnteredDays: facts.daily.enteredDays,
    dailyExpectedDays: expectedDaysInMonth(facts.month, facts.today),
    categoryTotal,
    categoryEnteredCount: facts.categoryAmounts.length,
    categoryExpectedCount,
    difference,
    status,
    isClosed,
    isFinal: status === "complete" && facts.income !== null,
  };
}

/**
 * 合計が一致していても、未入力の日やカテゴリが残っていれば完了とはみなさない。
 * 月の途中は全日分そろわないので、完了にはならない。
 */
export function entryStatus(input: {
  readonly isClosed: boolean;
  readonly dailyEnteredDays: number;
  readonly daysInMonth: number;
  readonly categoryEnteredCount: number;
  readonly categoryExpectedCount: number;
  readonly difference: number | null;
}): EntryStatus {
  if (input.dailyEnteredDays === 0 && input.categoryEnteredCount === 0) return "empty";
  const complete =
    input.isClosed &&
    input.dailyEnteredDays === input.daysInMonth &&
    input.categoryEnteredCount >= input.categoryExpectedCount &&
    input.difference === 0;
  return complete ? "complete" : "partial";
}

/**
 * カテゴリ別の内訳。有効なカテゴリと、当月か前月に金額があるカテゴリを表示順に並べる。
 * 割合はカテゴリ別支出の合計に対するもの。
 */
export function buildCategoryBreakdown(input: {
  readonly categories: readonly CategoryDto[];
  readonly current: readonly { readonly categoryId: string; readonly amount: number }[];
  readonly previous: readonly { readonly categoryId: string; readonly amount: number }[];
}): CategoryBreakdownItemDto[] {
  const current = new Map(input.current.map((c) => [c.categoryId, c.amount]));
  const previous = new Map(input.previous.map((c) => [c.categoryId, c.amount]));
  const total = input.current.length > 0 ? sum(input.current.map((c) => c.amount)) : null;

  return input.categories
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
    .filter((c) => c.isActive || current.has(c.id) || previous.has(c.id))
    .map((c) => {
      const amount = current.get(c.id) ?? null;
      return {
        categoryId: c.id,
        name: c.name,
        isActive: c.isActive,
        amount,
        previousAmount: previous.get(c.id) ?? null,
        share: amount !== null && total !== null && total > 0 ? amount / total : null,
      };
    });
}

/**
 * カテゴリごとの月別支出。有効なカテゴリと、期間内に金額があるカテゴリを表示順に並べる。
 * 未入力の月は 0 円とせず null にする。
 */
export function buildCategoryTrend(input: {
  readonly months: readonly string[];
  readonly categories: readonly CategoryDto[];
  readonly expenses: readonly {
    readonly month: string;
    readonly categoryId: string;
    readonly amount: number;
  }[];
}): CategoryTrendDto[] {
  const amountOf = new Map(input.expenses.map((e) => [`${e.categoryId}:${e.month}`, e.amount]));
  const entered = new Set(input.expenses.map((e) => e.categoryId));

  return input.categories
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
    .filter((c) => c.isActive || entered.has(c.id))
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      isActive: c.isActive,
      amounts: input.months.map((month) => amountOf.get(`${c.id}:${month}`) ?? null),
    }));
}
