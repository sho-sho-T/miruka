import { addMonths, isValidYearMonth, MAX_PERIOD_MONTHS } from "@contracts/household-public";

/** 推移ページの期間の選び方 */
/** 数字だけの値は URL で "6" のように引用符つきになるため、m を付ける */
export type PeriodPreset = "3m" | "6m" | "12m" | "year" | "all" | "custom";

export const PERIOD_PRESETS: readonly { value: PeriodPreset; label: string }[] = [
  { value: "3m", label: "3か月" },
  { value: "6m", label: "6か月" },
  { value: "12m", label: "12か月" },
  { value: "year", label: "今年" },
  { value: "all", label: "全期間" },
  { value: "custom", label: "期間を指定" },
];

export const DEFAULT_PERIOD: PeriodPreset = "12m";

const DEFAULT_CUSTOM_MONTHS = 12;

export interface PeriodSearch {
  range?: PeriodPreset;
  from?: string;
  to?: string;
}

const PRESET_VALUES = new Set<string>(PERIOD_PRESETS.map((p) => p.value));

/**
 * ?range=&from=&to= を検証する。不正な値・未来の月は無視する。
 * TanStack Router は検証結果を元の search に重ねるため、無効なときもキーを undefined で返して元の値を消す。
 */
export function validatePeriodSearch(
  search: Record<string, unknown>,
  current: string,
): PeriodSearch {
  const month = (value: unknown) =>
    isValidYearMonth(value) && value <= current ? value : undefined;
  const range =
    typeof search.range === "string" && PRESET_VALUES.has(search.range)
      ? (search.range as PeriodPreset)
      : undefined;
  const custom = range === "custom";
  return {
    range: range === DEFAULT_PERIOD ? undefined : range,
    from: custom ? month(search.from) : undefined,
    to: custom ? month(search.to) : undefined,
  };
}

export interface Period {
  readonly from: string;
  readonly to: string;
}

/**
 * 選んだ期間を、開始月と終了月にする。指定以外はすべて今月で終わる。
 * 長すぎる期間は、終わりから MAX_PERIOD_MONTHS か月に縮める。
 */
export function resolvePeriod(
  search: PeriodSearch,
  context: { readonly current: string; readonly firstRecordedMonth: string | null },
): Period {
  const { current } = context;
  const range = search.range ?? DEFAULT_PERIOD;
  let from: string;
  let to = current;
  switch (range) {
    case "3m":
    case "6m":
    case "12m":
      from = addMonths(current, -(Number.parseInt(range, 10) - 1));
      break;
    case "year":
      from = `${current.slice(0, 4)}-01`;
      break;
    case "all":
      from = context.firstRecordedMonth ?? current;
      break;
    case "custom": {
      to = search.to ?? current;
      from = search.from ?? addMonths(to, -(DEFAULT_CUSTOM_MONTHS - 1));
      if (from > to) [from, to] = [to, from];
      break;
    }
  }
  const earliest = addMonths(to, -(MAX_PERIOD_MONTHS - 1));
  return { from: from < earliest ? earliest : from > to ? to : from, to };
}
