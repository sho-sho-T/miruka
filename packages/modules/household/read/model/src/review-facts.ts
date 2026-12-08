import {
  addMonths,
  dayOfWeek,
  daysInMonth,
  isMonthClosed,
  median,
  monthRange,
  PREMISES_VERSION,
  type AccountDto,
  type BalancePointDto,
  type CategoryDto,
  type ReviewCategoryFactDto,
  type ReviewCategoryKind,
  type ReviewDayGroupDto,
  type ReviewFactsDto,
  type ReviewMonthTotalsDto,
} from "@contracts/household-public";

import { computeMonthEndBalances } from "./balances";
import { summarizeMonth } from "./month-summary";

/** 対象月より前に、何か月分さかのぼって比べるか（前年の同じ月を含む） */
export const REVIEW_HISTORY_MONTHS = 12;
/** カテゴリの性格（ふだん / その月ならでは）を判定するのに必要な過去の月数 */
const MIN_BASIS_MONTHS = 3;
/** 過去の月のうち、この割合以上の月で支出があれば「ふだんの支出」とみなす */
const EVERYDAY_RATIO = 0.6;
const MIN_STREAK_MONTHS = 3;
const TOP_DAYS = 3;
/** 入金が「いつもの月」のこの倍率以上なら、臨時の入金を含む可能性があるとみなす */
const INCOME_ABOVE_TYPICAL_RATIO = 1.2;
const MEMO_MAX_CHARS = 2000;
const PAST_MEMO_MAX_CHARS = 300;
const PAST_MEMO_COUNT = 6;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** レビューの材料。対象月と、その前 REVIEW_HISTORY_MONTHS か月分の記録 */
export interface ReviewMaterial {
  readonly month: string;
  readonly today: string;
  readonly categories: readonly CategoryDto[];
  readonly accounts: readonly Pick<AccountDto, "id" | "kind">[];
  /** 対象月の日別支出 */
  readonly dailyExpenses: readonly { readonly date: string; readonly amount: number }[];
  /** 期間内の月ごとの日別支出の合計 */
  readonly dailyTotals: readonly {
    readonly month: string;
    readonly total: number;
    readonly enteredDays: number;
  }[];
  readonly categoryExpenses: readonly {
    readonly month: string;
    readonly categoryId: string;
    readonly amount: number;
  }[];
  readonly incomes: readonly { readonly month: string; readonly amount: number }[];
  readonly memos: readonly { readonly month: string; readonly body: string }[];
  readonly balances: readonly BalancePointDto[];
}

/** レビューの材料として読み込む期間（古い順） */
export function reviewWindow(month: string): string[] {
  return monthRange(month, REVIEW_HISTORY_MONTHS + 1);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export { median };

function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function truncate(text: string, max: number): string {
  const trimmed = text.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
}

/** 過去の記録から、カテゴリが「ふだんの支出」か「その月ならではの支出」かを判定する */
export function classifyCategory(recordedMonths: number, spentMonths: number): ReviewCategoryKind {
  if (recordedMonths < MIN_BASIS_MONTHS) return "unknown";
  return spentMonths / recordedMonths >= EVERYDAY_RATIO ? "everyday" : "occasional";
}

/**
 * 対象月まで続けて増えている / 減っている月数。
 * series は古い順で、最後が対象月。途中に未入力（null）があればそこで途切れる。
 */
export function detectStreak(
  series: readonly (number | null)[],
): { direction: "up" | "down"; months: number } | null {
  const last = series.at(-1);
  const before = series.at(-2);
  if (last === null || last === undefined || before === null || before === undefined) return null;
  if (last === before) return null;
  const direction = last > before ? "up" : "down";
  let months = 1;
  for (let i = series.length - 1; i > 0; i -= 1) {
    const current = series[i];
    const previous = series[i - 1];
    if (current === null || current === undefined) break;
    if (previous === null || previous === undefined) break;
    if (direction === "up" ? current <= previous : current >= previous) break;
    months += 1;
  }
  return months >= MIN_STREAK_MONTHS ? { direction, months } : null;
}

function dayGroup(amounts: readonly number[]): ReviewDayGroupDto {
  const total = sum(amounts);
  return {
    days: amounts.length,
    total,
    averagePerDay: amounts.length > 0 ? Math.round(total / amounts.length) : 0,
  };
}

/**
 * AI に渡す事実を組み立てる。
 *
 * 金額の比較・合計・割合はすべてここで計算し、AI には計算させない（誤った数値を出させないため）。
 * 「金額が大きい = 悪い」と読まれないよう、ふだんの支出とその月ならではの支出を分けて示す。
 */
export function buildReviewFacts(material: ReviewMaterial): ReviewFactsDto {
  const { month, today } = material;
  const window = reviewWindow(month);
  const pastMonths = window.slice(0, -1);
  const previousMonth = addMonths(month, -1);
  const lastYearMonth = addMonths(month, -12);

  const incomeOf = new Map(material.incomes.map((i) => [i.month, i.amount]));
  const dailyOf = new Map(material.dailyTotals.map((d) => [d.month, d]));
  const categoryAmountOf = new Map(
    material.categoryExpenses.map((c) => [`${c.categoryId}:${c.month}`, c.amount]),
  );
  const monthsWithCategoryData = new Set(material.categoryExpenses.map((c) => c.month));
  const monthEnds = computeMonthEndBalances({
    months: window,
    accounts: material.accounts,
    records: material.balances,
  });
  const monthEndOf = new Map(monthEnds.map((m) => [m.month, m]));

  const totalsOf = (m: string): ReviewMonthTotalsDto => {
    const daily = dailyOf.get(m);
    const income = incomeOf.get(m) ?? null;
    const expense = daily && daily.enteredDays > 0 ? daily.total : null;
    return {
      month: m,
      income,
      expense,
      balance: income !== null && expense !== null ? income - expense : null,
    };
  };

  const summary = summarizeMonth({
    month,
    today,
    income: incomeOf.get(month) ?? null,
    daily: {
      total: dailyOf.get(month)?.total ?? 0,
      enteredDays: dailyOf.get(month)?.enteredDays ?? 0,
    },
    categoryAmounts: material.categoryExpenses.filter((c) => c.month === month),
    categories: material.categories,
  });

  const totals = totalsOf(month);
  const history = pastMonths
    .map((m) => ({ ...totalsOf(m), assetsTotal: monthEndOf.get(m)?.total ?? null }))
    .filter((m) => m.income !== null || m.expense !== null || m.assetsTotal !== null);
  const pastExpenses = history.flatMap((m) => (m.expense !== null ? [m.expense] : []));
  const pastIncomes = history.flatMap((m) => (m.income !== null ? [m.income] : []));
  const lastYear = totalsOf(lastYearMonth);

  // --- カテゴリ ---
  const basisMonths = pastMonths.filter((m) => monthsWithCategoryData.has(m));
  const categories: (ReviewCategoryFactDto & { readonly id: string })[] = material.categories
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
    .map((category) => {
      const amountIn = (m: string) => categoryAmountOf.get(`${category.id}:${m}`) ?? null;
      const amount = amountIn(month);
      const past = basisMonths.flatMap((m) => {
        const value = amountIn(m);
        return value === null ? [] : [value];
      });
      const typicalAmount = past.length >= 2 ? median(past) : null;
      const recordedMonths = past.length;
      const spentMonths = past.filter((value) => value > 0).length;
      return {
        id: category.id,
        name: category.name,
        amount,
        sharePercent:
          amount !== null && summary.categoryTotal !== null && summary.categoryTotal > 0
            ? percent(amount, summary.categoryTotal)
            : null,
        previousAmount: amountIn(previousMonth),
        lastYearAmount: amountIn(lastYearMonth),
        typicalAmount,
        diffFromTypical: amount !== null && typicalAmount !== null ? amount - typicalAmount : null,
        recordedMonths,
        spentMonths,
        kind: classifyCategory(recordedMonths, spentMonths),
        streak: detectStreak(window.map(amountIn)),
        isHighestInPeriod:
          amount !== null &&
          amount > 0 &&
          recordedMonths >= MIN_BASIS_MONTHS &&
          past.every((value) => value < amount),
      };
    })
    // 対象月にも過去にも記録が無いカテゴリは材料にならない
    .filter((c) => c.amount !== null || c.recordedMonths > 0);

  // --- ふだんの支出 / その月ならではの支出 ---
  const entered = categories.filter((c) => c.amount !== null);
  let spending: ReviewFactsDto["spending"] = null;
  if (entered.length > 0 && basisMonths.length >= MIN_BASIS_MONTHS) {
    const occasional = entered.filter((c) => c.kind === "occasional");
    // 判定できないカテゴリ（新しく作ったものなど）は、ふだんの支出の側に入れる
    const everyday = entered.filter((c) => c.kind !== "occasional");
    const everydayTotal = sum(everyday.map((c) => c.amount ?? 0));
    const everydayTypical = median(
      basisMonths.map((m) => sum(everyday.map((c) => categoryAmountOf.get(`${c.id}:${m}`) ?? 0))),
    );
    spending = {
      everydayTotal,
      everydayTypical,
      everydayDiff: everydayTypical !== null ? everydayTotal - everydayTypical : null,
      occasionalTotal: sum(occasional.map((c) => c.amount ?? 0)),
      occasionalCategoryNames: occasional.filter((c) => (c.amount ?? 0) > 0).map((c) => c.name),
      basisMonths: basisMonths.length,
    };
  }

  // --- 日々のリズム ---
  const days = material.dailyExpenses.filter((d) => d.date.startsWith(`${month}-`));
  let daily: ReviewFactsDto["daily"] = null;
  if (days.length > 0) {
    const total = sum(days.map((d) => d.amount));
    const isWeekend = (date: string) => [0, 6].includes(dayOfWeek(date));
    const half = (from: number, to: number) =>
      sum(
        days
          .filter((d) => Number(d.date.slice(8)) >= from && Number(d.date.slice(8)) <= to)
          .map((d) => d.amount),
      );
    daily = {
      enteredDays: days.length,
      noSpendDays: days.filter((d) => d.amount === 0).length,
      averagePerDay: Math.round(total / days.length),
      topDays: days
        .filter((d) => d.amount > 0)
        .toSorted((a, b) => b.amount - a.amount || (a.date < b.date ? -1 : 1))
        .slice(0, TOP_DAYS)
        .map((d) => ({
          date: d.date,
          weekday: WEEKDAYS[dayOfWeek(d.date)]!,
          amount: d.amount,
          sharePercent: percent(d.amount, total),
        })),
      weekend: dayGroup(days.filter((d) => isWeekend(d.date)).map((d) => d.amount)),
      weekday: dayGroup(days.filter((d) => !isWeekend(d.date)).map((d) => d.amount)),
      firstHalfTotal: half(1, 15),
      secondHalfTotal: half(16, 31),
      days: days
        .map((d) => ({ date: d.date, amount: d.amount }))
        .toSorted((a, b) => byKey(a.date, b.date)),
    };
  }

  // --- 共通資産 ---
  const monthEnd = monthEndOf.get(month)!;
  const previousEnd = monthEndOf.get(previousMonth);
  const totalAt = (m: string) => monthEndOf.get(m)?.total ?? null;
  const changeSince = (m: string) => {
    const before = totalAt(m);
    return monthEnd.total !== null && before !== null ? monthEnd.total - before : null;
  };
  const assets: ReviewFactsDto["assets"] = {
    monthEndTotal: monthEnd.total,
    change: monthEnd.change,
    gapFromBalance:
      monthEnd.change !== null && totals.balance !== null ? monthEnd.change - totals.balance : null,
    accounts: material.accounts.map((account) => {
      const current = monthEnd.balances.find((b) => b.accountId === account.id)?.amount ?? null;
      const before = previousEnd?.balances.find((b) => b.accountId === account.id)?.amount ?? null;
      return {
        kind: account.kind,
        monthEnd: current,
        change: current !== null && before !== null ? current - before : null,
      };
    }),
    changeOverHalfYear: changeSince(addMonths(month, -6)),
    changeOverYear: changeSince(lastYearMonth),
  };

  const memoOf = new Map(material.memos.map((m) => [m.month, m.body]));
  const allExpenses = totals.expense !== null ? [...pastExpenses, totals.expense] : [];
  const typicalIncome = pastIncomes.length >= 2 ? median(pastIncomes) : null;
  const incomeAboveTypical =
    totals.income !== null &&
    typicalIncome !== null &&
    typicalIncome > 0 &&
    totals.income >= typicalIncome * INCOME_ABOVE_TYPICAL_RATIO
      ? totals.income - typicalIncome
      : null;

  return {
    month,
    isClosed: isMonthClosed(month, today),
    completeness: {
      daysInMonth: daysInMonth(month),
      dailyEnteredDays: summary.dailyEnteredDays,
      categoryEnteredCount: summary.categoryEnteredCount,
      categoryExpectedCount: summary.categoryExpectedCount,
      hasIncome: totals.income !== null,
      hasMonthEndAssets: monthEnd.total !== null,
      difference: summary.difference,
    },
    totals,
    previousMonth: totalsOf(previousMonth),
    sameMonthLastYear: lastYear.income !== null || lastYear.expense !== null ? lastYear : null,
    history: {
      months: history,
      typicalExpense: pastExpenses.length >= 2 ? median(pastExpenses) : null,
      typicalIncome,
      incomeAboveTypical,
      expenseRank:
        totals.expense !== null && pastExpenses.length >= 2
          ? {
              rank: allExpenses.filter((value) => value > totals.expense!).length + 1,
              of: allExpenses.length,
            }
          : null,
    },
    spending,
    categories: categories.map(({ id: _id, ...rest }) => rest),
    daily,
    assets,
    memo: memoOf.has(month) ? truncate(memoOf.get(month)!, MEMO_MAX_CHARS) : null,
    pastMemos: pastMonths
      .toReversed()
      .flatMap((m) =>
        memoOf.has(m) ? [{ month: m, body: truncate(memoOf.get(m)!, PAST_MEMO_MAX_CHARS) }] : [],
      )
      .slice(0, PAST_MEMO_COUNT),
  };
}

/** レビューを作れるだけの記録があるか（支出が1件も無い月は書くことが無い） */
export function canGenerateReview(facts: ReviewFactsDto): boolean {
  return facts.totals.expense !== null || facts.categories.some((c) => c.amount !== null);
}

/**
 * まだそろっていない記録。作成は止めないが、そろえてから作るほうが確かな内容になることを伝える。
 * 責める言い方にしない（docs/DESIGN.md「体験の方針」）。
 */
export function reviewMissingNotes(facts: ReviewFactsDto): string[] {
  const c = facts.completeness;
  const notes: string[] = [];
  if (!facts.isClosed)
    notes.push("月の途中です（月が終わってから作ると、1か月を通して振り返れます）");
  const expectedDays = facts.isClosed ? c.daysInMonth : c.dailyEnteredDays;
  if (c.dailyEnteredDays < expectedDays) {
    notes.push(`日別の支出があと${expectedDays - c.dailyEnteredDays}日分`);
  }
  if (c.categoryEnteredCount < c.categoryExpectedCount) {
    notes.push(
      c.categoryEnteredCount === 0
        ? "カテゴリ別の支出（何に使ったかの振り返りに使います）"
        : `カテゴリ別の支出があと${c.categoryExpectedCount - c.categoryEnteredCount}カテゴリ`,
    );
  }
  if (!c.hasIncome) notes.push("収入（共通口座への入金）");
  if (facts.isClosed && !c.hasMonthEndAssets) notes.push("月末の残高");
  if (facts.memo === null)
    notes.push("メモ（できごとを書いておくと、背景をふまえたレビューになります）");
  return notes;
}

function byKey(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * 材料のハッシュ。レビューを作ったあとに記録やメモが変わったかを判定する。
 * 計算済みの事実ではなく元の記録から作るので、集計方法を変えても過去のレビューが「古い」扱いにならない。
 * 改ざん検知ではなく変更検知が目的のため、暗号学的ハッシュは使わない（cyrb53）。
 *
 * 数字の前提の版（PREMISES_VERSION）も含める。前提が新しくなったら、記録が同じでも作り直せるようにするため。
 * premisesVersion に 0 を渡すと、前提の版を含めない（前提を導入する前の）ハッシュになる。
 * 「記録は変わっていないが、前提だけが新しくなった」ことの判定に使う。
 */
export function hashReviewMaterial(
  material: ReviewMaterial,
  premisesVersion: number = PREMISES_VERSION,
): string {
  const window = new Set(reviewWindow(material.month));
  const monthEnds = computeMonthEndBalances({
    months: [...window],
    accounts: material.accounts,
    records: material.balances,
  });
  const canonical = JSON.stringify({
    month: material.month,
    isClosed: isMonthClosed(material.month, material.today),
    categories: material.categories
      .map((c) => [c.id, c.name, c.isActive] as const)
      .toSorted((a, b) => byKey(a[0], b[0])),
    daily: material.dailyExpenses
      .filter((d) => d.date.startsWith(`${material.month}-`))
      .map((d) => `${d.date}:${d.amount}`)
      .toSorted(),
    dailyTotals: material.dailyTotals
      .filter((d) => window.has(d.month))
      .map((d) => `${d.month}:${d.total}:${d.enteredDays}`)
      .toSorted(),
    categoryExpenses: material.categoryExpenses
      .filter((c) => window.has(c.month))
      .map((c) => `${c.month}:${c.categoryId}:${c.amount}`)
      .toSorted(),
    incomes: material.incomes
      .filter((i) => window.has(i.month))
      .map((i) => `${i.month}:${i.amount}`)
      .toSorted(),
    memos: material.memos
      .filter((m) => window.has(m.month))
      .map((m) => `${m.month}:${m.body}`)
      .toSorted(),
    monthEnds: monthEnds.map((m) => [m.month, m.balances.map((b) => b.amount)]),
    ...(premisesVersion > 0 ? { premises: premisesVersion } : {}),
  });
  return cyrb53(canonical);
}

function cyrb53(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}
