import { describe, expect, test } from "vitest";

import type { MonthEndBalanceDto, MonthSummaryDto } from "./dto";
import { assetTrend, median, monthsBetween, monthsOf, summarizePeriod } from "./period";

function month(
  ym: string,
  values: { income?: number | null; expense?: number | null } = {},
): MonthSummaryDto {
  const income = values.income ?? null;
  const expense = values.expense ?? null;
  return {
    month: ym,
    income,
    expense,
    balance: income !== null && expense !== null ? income - expense : null,
    daysInMonth: 30,
    dailyEnteredDays: expense === null ? 0 : 30,
    dailyExpectedDays: 30,
    categoryTotal: null,
    categoryEnteredCount: 0,
    categoryExpectedCount: 0,
    difference: null,
    status: expense === null ? "empty" : "partial",
    isClosed: true,
    isFinal: false,
  };
}

function monthEnd(ym: string, total: number | null, change: number | null): MonthEndBalanceDto {
  return { month: ym, balances: [], total, change };
}

describe("monthsBetween / monthsOf", () => {
  test("両端を含めて数え、年をまたげる", () => {
    expect(monthsBetween("2025-11", "2026-02")).toBe(4);
    expect(monthsOf("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(monthsBetween("2026-03", "2026-03")).toBe(1);
  });

  test("開始が終了より後なら 0", () => {
    expect(monthsBetween("2026-03", "2026-02")).toBe(0);
    expect(monthsOf("2026-03", "2026-02")).toEqual([]);
  });
});

describe("summarizePeriod", () => {
  test("記録のある月だけを足し、未入力の月を 0 円として扱わない", () => {
    const summary = summarizePeriod({
      months: [
        month("2026-09", { income: 400_000, expense: 300_000 }),
        month("2026-10", { expense: 200_000 }),
        month("2026-11"),
      ],
      monthEnds: [],
      today: "2026-12-06",
    });
    expect(summary).toMatchObject({
      fromMonth: "2026-09",
      toMonth: "2026-11",
      monthCount: 3,
      incomeTotal: 400_000,
      incomeMonths: 1,
      expenseTotal: 500_000,
      expenseMonths: 2,
      balanceTotal: 100_000,
      balanceMonths: 1,
      averageIncome: 400_000,
      averageExpense: 250_000,
      assets: null,
    });
  });

  test("月平均は終わった月だけで計算する（今月の途中の支出で平均を下げない）", () => {
    const summary = summarizePeriod({
      months: [
        month("2026-11", { income: 400_000, expense: 300_000 }),
        month("2026-12", { income: 400_000, expense: 20_000 }),
      ],
      monthEnds: [],
      today: "2026-12-06",
    });
    expect(summary.expenseTotal).toBe(320_000);
    expect(summary.averageExpense).toBe(300_000);
    expect(summary.averageIncome).toBe(400_000);
  });

  test("記録が1つも無ければ合計・平均は null", () => {
    const summary = summarizePeriod({
      months: [month("2026-11")],
      monthEnds: [monthEnd("2026-11", null, null)],
      today: "2026-12-06",
    });
    expect(summary).toMatchObject({
      incomeTotal: null,
      expenseTotal: null,
      balanceTotal: null,
      averageIncome: null,
      averageExpense: null,
      assets: null,
    });
  });

  test("資産の増減は、期間の前月末からいちばん新しい月末までで比べる", () => {
    const summary = summarizePeriod({
      months: [],
      monthEnds: [
        monthEnd("2026-09", 5_100_000, 100_000),
        monthEnd("2026-10", null, null),
        monthEnd("2026-11", 5_400_000, null),
        monthEnd("2026-12", null, null),
      ],
      today: "2026-12-06",
    });
    expect(summary.assets).toEqual({
      startMonth: "2026-08",
      startTotal: 5_000_000,
      endMonth: "2026-11",
      endTotal: 5_400_000,
      change: 400_000,
      months: 3,
      changePerMonth: 133_333,
    });
  });

  test("前月末が分からなければ、期間内でいちばん古い月末から比べる", () => {
    const summary = summarizePeriod({
      months: [],
      monthEnds: [monthEnd("2026-09", 5_100_000, null), monthEnd("2026-10", 5_000_000, -100_000)],
      today: "2026-12-06",
    });
    expect(summary.assets).toMatchObject({
      startMonth: "2026-09",
      endMonth: "2026-10",
      change: -100_000,
    });
  });

  test("月末の合計が1か月分しか無く、前月末も分からなければ増減は出さない", () => {
    const summary = summarizePeriod({
      months: [],
      monthEnds: [monthEnd("2026-09", 5_100_000, null)],
      today: "2026-12-06",
    });
    expect(summary.assets).toBeNull();
  });

  test("いつもの月（中央値）は、臨時の入金や一時的な大きな支出に引っ張られない。平均の分母も返す", () => {
    const summary = summarizePeriod({
      months: [
        month("2026-07", { income: 300_000, expense: 250_000 }),
        // 結婚式とボーナスからの追加があった月
        month("2026-08", { income: 900_000, expense: 1_450_000 }),
        month("2026-09", { income: 300_000, expense: 260_000 }),
        month("2026-10", { expense: 240_000 }),
        // 今月（途中）は平均にも中央値にも入れない
        month("2026-12", { income: 300_000, expense: 10_000 }),
      ],
      monthEnds: [],
      today: "2026-12-06",
    });
    expect(summary).toMatchObject({
      averageIncome: 500_000,
      averageIncomeMonths: 3,
      typicalIncome: 300_000,
      averageExpense: 550_000,
      averageExpenseMonths: 4,
      typicalExpense: 255_000,
    });
  });

  test("終わった月が3か月に満たなければ、いつもの月は出さない", () => {
    const summary = summarizePeriod({
      months: [
        month("2026-10", { income: 300_000, expense: 250_000 }),
        month("2026-11", { income: 300_000, expense: 260_000 }),
      ],
      monthEnds: [],
      today: "2026-12-06",
    });
    expect(summary.typicalIncome).toBeNull();
    expect(summary.typicalExpense).toBeNull();
    expect(summary.averageExpenseMonths).toBe(2);
  });
});

describe("median", () => {
  test("奇数個は真ん中、偶数個は真ん中2つの平均（円に丸める）", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 4, 100])).toBe(3);
    expect(median([1, 2])).toBe(2);
  });
});

describe("assetTrend（共通資産の半年・1年の増減）", () => {
  const ends = (totals: Record<string, number | null>): MonthEndBalanceDto[] =>
    monthsOf("2025-11", "2026-12").map((ym) => monthEnd(ym, totals[ym] ?? null, null));

  test("いちばん新しい月末を基準に、6か月前・12か月前の月末と比べる", () => {
    expect(
      assetTrend(
        ends({
          "2025-12": 4_000_000,
          "2026-06": 4_900_000,
          "2026-11": 5_100_000,
          "2026-12": 5_200_000,
        }),
      ),
    ).toEqual({
      endMonth: "2026-12",
      endTotal: 5_200_000,
      halfYear: {
        startMonth: "2026-06",
        startTotal: 4_900_000,
        change: 300_000,
        changePerMonth: 50_000,
      },
      year: {
        startMonth: "2025-12",
        startTotal: 4_000_000,
        change: 1_200_000,
        changePerMonth: 100_000,
      },
    });
  });

  test("今月の月末がまだ無ければ、前月末を基準にする", () => {
    const trend = assetTrend(
      ends({ "2025-11": 4_000_000, "2026-05": 4_600_000, "2026-11": 4_300_000 }),
    );
    expect(trend).toMatchObject({
      endMonth: "2026-11",
      halfYear: { startMonth: "2026-05", change: -300_000, changePerMonth: -50_000 },
      year: { startMonth: "2025-11", change: 300_000, changePerMonth: 25_000 },
    });
  });

  test("比べる月末がそろっていなければ null（推測で埋めない）", () => {
    expect(assetTrend(ends({ "2026-11": 4_300_000, "2026-08": 4_000_000 }))).toMatchObject({
      halfYear: null,
      year: null,
    });
    // 基準にできる月末（今月か前月）が無い
    expect(assetTrend(ends({ "2026-09": 4_000_000, "2026-03": 3_000_000 }))).toBeNull();
    expect(assetTrend([])).toBeNull();
  });
});
