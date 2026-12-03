import { HouseholdQueryType, type HouseholdQuery } from "@contracts/household-public";
import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import type { HouseholdReadRepository } from "@modules/household-read-model";
import { describe, expect, test } from "vitest";

import { HouseholdQueryBusImpl } from "./household-query-bus-impl";

const emptyRepository: HouseholdReadRepository = {
  listCategories: async () => [
    { id: "food", name: "食費", sortOrder: 1, isActive: true, version: 1 },
  ],
  listAccounts: async () => [
    { id: "main", kind: "main", name: "メイン", sortOrder: 1, version: 1 },
    { id: "savings", kind: "savings", name: "貯蓄用", sortOrder: 2, version: 1 },
  ],
  listDailyExpenses: async () => [],
  sumDailyExpensesByMonth: async () => [],
  listCategoryExpenses: async () => [],
  listIncomes: async () => [],
  findMemo: async () => null,
  listBalances: async () => [],
};

const clock = () => new Date("2026-12-03T03:00:00Z");

describe("HouseholdQueryBusImpl", () => {
  test("未ログインのコンテキストには家計データを返さない", async () => {
    const bus = new HouseholdQueryBusImpl(emptyRepository, clock);
    const result = await bus.execute(
      { queryType: HouseholdQueryType.GetCategories },
      createPublicContext(),
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdUnauthorized");
  });

  test("知らないクエリはエラー", async () => {
    const bus = new HouseholdQueryBusImpl(emptyRepository, clock);
    const result = await bus.execute(
      { queryType: "Unknown" } as unknown as HouseholdQuery,
      createProtectedContext("u"),
    );
    expect(result._unsafeUnwrapErr().tag).toBe("UnknownHouseholdOperation");
  });

  test("データが無い月は、すべて未入力として返す", async () => {
    const bus = new HouseholdQueryBusImpl(emptyRepository, clock);
    const detail = (
      await bus.execute(
        { queryType: HouseholdQueryType.GetMonthDetail, month: "2026-12" },
        createProtectedContext("u"),
      )
    )._unsafeUnwrap();
    expect(detail.today).toBe("2026-12-03");
    expect(detail.summary).toMatchObject({ expense: null, income: null, status: "empty" });
    expect(detail.previousSummary.month).toBe("2026-11");

    const assets = (
      await bus.execute(
        { queryType: HouseholdQueryType.GetAssetOverview, endMonth: "2026-12", months: 6 },
        createProtectedContext("u"),
      )
    )._unsafeUnwrap();
    expect(assets.latest.total).toBeNull();
    expect(assets.latest.missingAccountIds).toEqual(["main", "savings"]);
    expect(assets.monthEnds).toHaveLength(6);
    expect(assets.changeFromPreviousMonthEnd).toBeNull();
  });

  test("月別推移には、カテゴリごとの月別支出も含める", async () => {
    const bus = new HouseholdQueryBusImpl(
      {
        ...emptyRepository,
        listCategoryExpenses: async () => [
          {
            month: "2026-11",
            categoryId: "food",
            amount: 42000,
            version: 1,
            updatedAt: "2026-12-01T00:00:00Z",
            updatedByName: null,
          },
        ],
      },
      clock,
    );
    const trend = (
      await bus.execute(
        { queryType: HouseholdQueryType.GetMonthlyTrend, endMonth: "2026-12", months: 3 },
        createProtectedContext("u"),
      )
    )._unsafeUnwrap();
    expect(trend.months.map((m) => m.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(trend.categories).toEqual([
      { categoryId: "food", name: "食費", isActive: true, amounts: [null, 42000, null] },
    ]);
  });
});
