import { describe, expect, test } from "vitest";

import type { MonthEndBalanceDto, MonthSummaryDto } from "./dto";
import { monthsBetween, monthsOf, summarizePeriod } from "./period";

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
});
