import type { AccountDto, CategoryDto } from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import { buildRecordExport, type RecordExportMaterial } from "./record-export";

const categories: CategoryDto[] = [
  { id: "food", name: "食費", sortOrder: 1, isActive: true, version: 1 },
  { id: "daily", name: "日用品", sortOrder: 2, isActive: true, version: 1 },
  { id: "party", name: "交際費", sortOrder: 3, isActive: false, version: 1 },
  { id: "unused", name: "使っていない", sortOrder: 4, isActive: false, version: 1 },
];

const accounts: AccountDto[] = [
  { id: "s", kind: "savings", name: "サンプル銀行・貯蓄用", sortOrder: 2, version: 1 },
  { id: "m", kind: "main", name: "サンプル銀行・代表口座", sortOrder: 1, version: 1 },
];

function material(overrides: Partial<RecordExportMaterial> = {}): RecordExportMaterial {
  return {
    fromMonth: "2026-10",
    toMonth: "2026-12",
    today: "2026-12-03",
    categories,
    accounts,
    dailyExpenses: [],
    categoryExpenses: [],
    incomes: [],
    memos: [],
    balances: [],
    ...overrides,
  };
}

describe("buildRecordExport", () => {
  test("期間のすべての月を古い順に並べ、日別は今日までの全日を未入力（null）と 0 円で区別する", () => {
    const result = buildRecordExport(
      material({
        dailyExpenses: [
          { date: "2026-12-01", amount: 1200 },
          { date: "2026-12-02", amount: 0 },
        ],
      }),
    );
    expect(result.months.map((m) => m.summary.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(result.months[0]!.days).toHaveLength(31);
    expect(result.months[2]!.days).toEqual([
      { date: "2026-12-01", amount: 1200 },
      { date: "2026-12-02", amount: 0 },
      { date: "2026-12-03", amount: null },
    ]);
    expect(result.months[2]!.summary).toMatchObject({ expense: 1200, dailyEnteredDays: 2 });
    expect(result.months[1]!.summary.expense).toBeNull();
  });

  test("カテゴリは有効なものと期間内に金額があるものを並べ、期間の合計・平均・割合を出す", () => {
    const result = buildRecordExport(
      material({
        categoryExpenses: [
          { month: "2026-10", categoryId: "food", amount: 60_000 },
          { month: "2026-11", categoryId: "food", amount: 80_000 },
          { month: "2026-11", categoryId: "party", amount: 60_000 },
          { month: "2026-11", categoryId: "daily", amount: 0 },
        ],
      }),
    );
    expect(result.categories).toEqual([
      {
        name: "食費",
        isActive: true,
        total: 140_000,
        average: 70_000,
        share: 0.7,
        enteredMonths: 2,
      },
      { name: "日用品", isActive: true, total: 0, average: 0, share: 0, enteredMonths: 1 },
      {
        name: "交際費",
        isActive: false,
        total: 60_000,
        average: 60_000,
        share: 0.3,
        enteredMonths: 1,
      },
    ]);
    expect(result.months.map((m) => m.categoryAmounts)).toEqual([
      [60_000, null, null],
      [80_000, 0, 60_000],
      [null, null, null],
    ]);
  });

  test("口座は名前を出さず、表示順の種類だけで月末残高を渡す", () => {
    const result = buildRecordExport(
      material({
        balances: [
          { accountId: "m", date: "2026-09-30", amount: 1_000_000 },
          { accountId: "s", date: "2026-09-30", amount: 4_000_000 },
          { accountId: "m", date: "2026-10-31", amount: 1_100_000 },
          { accountId: "s", date: "2026-10-31", amount: 4_200_000 },
          { accountId: "m", date: "2026-11-15", amount: 900_000 },
        ],
      }),
    );
    expect(result.accountKinds).toEqual(["main", "savings"]);
    expect(result.months[0]!.monthEnd).toEqual({
      balances: [
        { kind: "main", amount: 1_100_000 },
        { kind: "savings", amount: 4_200_000 },
      ],
      total: 5_300_000,
      change: 300_000,
    });
    // 月の途中の記録は月末残高にしない
    expect(result.months[1]!.monthEnd.total).toBeNull();
    expect(result.summary.assets).toMatchObject({
      startMonth: "2026-09",
      endMonth: "2026-10",
      change: 300_000,
    });
    expect(JSON.stringify(result)).not.toContain("サンプル銀行");
  });

  test("メモは本文だけを渡し、空白だけのメモは無しとして扱う", () => {
    const result = buildRecordExport(
      material({
        memos: [
          { month: "2026-10", body: "  ダイニングテーブルを購入した\n" },
          { month: "2026-11", body: " \n " },
        ],
      }),
    );
    expect(result.months.map((m) => m.memo)).toEqual(["ダイニングテーブルを購入した", null, null]);
  });

  test("期間のまとめは収入・支出が記録された月から計算する", () => {
    const result = buildRecordExport(
      material({
        incomes: [
          { month: "2026-10", amount: 400_000 },
          { month: "2026-11", amount: 410_000 },
        ],
        dailyExpenses: [
          { date: "2026-10-05", amount: 300_000 },
          { date: "2026-11-05", amount: 350_000 },
        ],
      }),
    );
    expect(result.summary).toMatchObject({
      fromMonth: "2026-10",
      toMonth: "2026-12",
      monthCount: 3,
      incomeTotal: 810_000,
      expenseTotal: 650_000,
      balanceTotal: 160_000,
      averageExpense: 325_000,
    });
  });
});
