import { datesOfMonth } from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import {
  buildCategoryBreakdown,
  buildCategoryTrend,
  summarizeMonth,
  type MonthFacts,
} from "./month-summary";

const categories = [
  { id: "housing", isActive: true },
  { id: "food", isActive: true },
  { id: "daily", isActive: true },
  { id: "other", isActive: true },
  { id: "old", isActive: false },
];

function facts(overrides: Partial<MonthFacts>): MonthFacts {
  return {
    month: "2026-11",
    today: "2026-12-03",
    income: null,
    daily: { total: 0, enteredDays: 0 },
    categoryAmounts: [],
    categories,
    ...overrides,
  };
}

/** 11月（30日）を全日入力し、合計を total にする */
function fullNovember(total: number) {
  return { total, enteredDays: datesOfMonth("2026-11").length };
}

function days(...amounts: number[]) {
  return { total: amounts.reduce((a, b) => a + b, 0), enteredDays: amounts.length };
}

const requirementExampleCategories = [
  { categoryId: "housing", amount: 80000 },
  { categoryId: "food", amount: 60000 },
  { categoryId: "daily", amount: 20000 },
  { categoryId: "other", amount: 90000 },
];

describe("summarizeMonth", () => {
  test("月間支出は日別支出の合計で、カテゴリ別支出と二重計上しない（要件の例: 250,000円）", () => {
    const summary = summarizeMonth(
      facts({ daily: fullNovember(250000), categoryAmounts: requirementExampleCategories }),
    );
    expect(summary.expense).toBe(250000);
    expect(summary.categoryTotal).toBe(250000);
    expect(summary.difference).toBe(0);
  });

  test("月間収支 = 収入 − 日別支出の合計（要件の例: 300,000 − 236,000 = +64,000）", () => {
    const summary = summarizeMonth(facts({ income: 300000, daily: days(200000, 36000) }));
    expect(summary.balance).toBe(64000);
  });

  test("支出が収入を上回るとマイナスになる", () => {
    const summary = summarizeMonth(facts({ income: 100000, daily: days(150000) }));
    expect(summary.balance).toBe(-50000);
  });

  test("差額 = 日別支出の合計 − カテゴリ別支出の合計", () => {
    const summary = summarizeMonth(
      facts({
        daily: days(100000, 20000),
        categoryAmounts: [{ categoryId: "food", amount: 100000 }],
      }),
    );
    expect(summary.difference).toBe(20000);
  });

  test("未入力は 0 円として扱わず null になる", () => {
    const summary = summarizeMonth(facts({}));
    expect(summary).toMatchObject({
      income: null,
      expense: null,
      balance: null,
      categoryTotal: null,
      difference: null,
      status: "empty",
      isFinal: false,
    });
  });

  test("0円の日だけ入力されている場合は支出 0 円（未入力ではない）", () => {
    const summary = summarizeMonth(facts({ daily: days(0, 0), income: 0 }));
    expect(summary.expense).toBe(0);
    expect(summary.balance).toBe(0);
    expect(summary.dailyEnteredDays).toBe(2);
  });

  test("収入が未入力なら収支は出さない", () => {
    const summary = summarizeMonth(facts({ daily: days(1000) }));
    expect(summary.balance).toBeNull();
  });

  test("全日・全カテゴリ入力済みで合計が一致すれば完了、収入もあれば確定", () => {
    const summary = summarizeMonth(
      facts({
        income: 300000,
        daily: fullNovember(250000),
        categoryAmounts: requirementExampleCategories,
      }),
    );
    expect(summary.status).toBe("complete");
    expect(summary.isFinal).toBe(true);
  });

  test("合計が一致していても未入力の日が残っていれば完了ではない", () => {
    const summary = summarizeMonth(
      facts({ daily: days(250000), categoryAmounts: requirementExampleCategories }),
    );
    expect(summary.difference).toBe(0);
    expect(summary.status).toBe("partial");
  });

  test("合計が一致していても未入力のカテゴリが残っていれば完了ではない", () => {
    const summary = summarizeMonth(
      facts({
        daily: fullNovember(250000),
        categoryAmounts: [{ categoryId: "other", amount: 250000 }],
      }),
    );
    expect(summary.difference).toBe(0);
    expect(summary.status).toBe("partial");
  });

  test("合計が一致しなければ完了ではない（保存は許容されるが状態は入力途中）", () => {
    const summary = summarizeMonth(
      facts({
        daily: fullNovember(250001),
        categoryAmounts: requirementExampleCategories,
      }),
    );
    expect(summary.status).toBe("partial");
  });

  test("今月は全日入力していても月が終わるまで完了にならない", () => {
    const summary = summarizeMonth(
      facts({
        month: "2026-12",
        today: "2026-12-03",
        daily: days(100, 200, 300),
      }),
    );
    expect(summary.dailyExpectedDays).toBe(3);
    expect(summary.isClosed).toBe(false);
    expect(summary.status).toBe("partial");
  });

  test("無効化したカテゴリに金額があれば、入力対象として数える", () => {
    const summary = summarizeMonth(
      facts({ categoryAmounts: [{ categoryId: "old", amount: 1000 }] }),
    );
    expect(summary.categoryExpectedCount).toBe(5);
    expect(summary.categoryEnteredCount).toBe(1);
    expect(summary.categoryTotal).toBe(1000);
  });

  test("うるう年の2月は29日分そろって完了", () => {
    const summary = summarizeMonth(
      facts({
        month: "2028-02",
        today: "2028-03-01",
        daily: { total: 29000, enteredDays: 29 },
        categoryAmounts: [
          { categoryId: "housing", amount: 29000 },
          { categoryId: "food", amount: 0 },
          { categoryId: "daily", amount: 0 },
          { categoryId: "other", amount: 0 },
        ],
      }),
    );
    expect(summary.daysInMonth).toBe(29);
    expect(summary.expense).toBe(29000);
    expect(summary.status).toBe("complete");
  });
});

describe("buildCategoryBreakdown", () => {
  const dtoCategories = [
    { id: "food", name: "食費", sortOrder: 2, isActive: true, version: 1 },
    { id: "housing", name: "住居費", sortOrder: 1, isActive: true, version: 1 },
    { id: "old", name: "旧カテゴリ", sortOrder: 3, isActive: false, version: 2 },
    { id: "unused", name: "使っていない", sortOrder: 4, isActive: false, version: 2 },
  ];

  test("表示順に並び、金額・割合・前月の金額を持つ", () => {
    const items = buildCategoryBreakdown({
      categories: dtoCategories,
      current: [
        { categoryId: "food", amount: 60000 },
        { categoryId: "housing", amount: 140000 },
      ],
      previous: [{ categoryId: "food", amount: 50000 }],
    });
    expect(items.map((i) => i.categoryId)).toEqual(["housing", "food"]);
    expect(items[0]).toMatchObject({ amount: 140000, share: 0.7, previousAmount: null });
    expect(items[1]).toMatchObject({ amount: 60000, share: 0.3, previousAmount: 50000 });
  });

  test("無効化したカテゴリも、金額があれば過去の集計として表示する", () => {
    const items = buildCategoryBreakdown({
      categories: dtoCategories,
      current: [],
      previous: [{ categoryId: "old", amount: 3000 }],
    });
    expect(items.map((i) => i.categoryId)).toEqual(["housing", "food", "old"]);
    expect(items.every((i) => i.amount === null && i.share === null)).toBe(true);
  });
});

describe("buildCategoryTrend", () => {
  const trendCategories = [
    { id: "food", name: "食費", sortOrder: 2, isActive: true, version: 1 },
    { id: "housing", name: "住居費", sortOrder: 1, isActive: true, version: 1 },
    { id: "old", name: "旧カテゴリ", sortOrder: 3, isActive: false, version: 1 },
    { id: "unused", name: "使っていない", sortOrder: 4, isActive: false, version: 1 },
  ];

  test("月の並びに合わせて金額を並べ、未入力の月は 0 円ではなく null にする", () => {
    const trend = buildCategoryTrend({
      months: ["2026-10", "2026-11", "2026-12"],
      categories: trendCategories,
      expenses: [
        { month: "2026-10", categoryId: "food", amount: 50000 },
        { month: "2026-12", categoryId: "food", amount: 0 },
        { month: "2026-11", categoryId: "housing", amount: 80000 },
      ],
    });
    expect(trend.find((c) => c.categoryId === "food")?.amounts).toEqual([50000, null, 0]);
    expect(trend.find((c) => c.categoryId === "housing")?.amounts).toEqual([null, 80000, null]);
  });

  test("有効なカテゴリと期間内に金額がある無効カテゴリを、表示順に並べる", () => {
    const trend = buildCategoryTrend({
      months: ["2026-11", "2026-12"],
      categories: trendCategories,
      expenses: [{ month: "2026-11", categoryId: "old", amount: 1200 }],
    });
    expect(trend.map((c) => c.categoryId)).toEqual(["housing", "food", "old"]);
    expect(trend.at(-1)).toMatchObject({ isActive: false, amounts: [1200, null] });
  });
});
