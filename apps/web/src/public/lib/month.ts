import {
  currentYearMonth,
  isValidYearMonth,
  TrendMonthsSchema,
  type TrendMonths,
} from "@contracts/household-public";

export interface MonthSearch {
  month?: string;
}

/**
 * ?month=YYYY-MM を検証する。不正な値・未来の月は無視して今月扱いにする。
 * TanStack Router は検証結果を元の search に重ねるため、無効なときもキーを undefined で返して元の値を消す。
 */
export function validateMonthSearch(search: Record<string, unknown>): MonthSearch {
  const month = search.month;
  if (isValidYearMonth(month) && month <= currentYearMonth()) return { month };
  return { month: undefined };
}

export function resolveMonth(search: MonthSearch): string {
  return search.month ?? currentYearMonth();
}

export interface RangeSearch {
  range?: TrendMonths;
}

export const RANGE_OPTIONS: readonly TrendMonths[] = [3, 6, 12, 24];

export function validateRangeSearch(search: Record<string, unknown>): RangeSearch {
  const parsed = TrendMonthsSchema.safeParse(Number(search.range));
  return { range: parsed.success ? parsed.data : undefined };
}
