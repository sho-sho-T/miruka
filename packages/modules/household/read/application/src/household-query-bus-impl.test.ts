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
  listMemos: async () => [],
  findReview: async () => null,
  listReviews: async () => [],
  hasRunningReviewGeneration: async () => false,
  countReviewGenerationsSince: async () => 0,
  listBalances: async () => [],
  findFirstRecordedMonth: async () => null,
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

  describe("AI 家計レビュー", () => {
    const reviewOf = async (repository: HouseholdReadRepository, month = "2026-11") =>
      (
        await new HouseholdQueryBusImpl(repository, clock, { reviewGenerator: "gemini" }).execute(
          { queryType: HouseholdQueryType.GetMonthlyReview, month },
          createProtectedContext("u"),
        )
      )._unsafeUnwrap();

    const withExpenses: HouseholdReadRepository = {
      ...emptyRepository,
      listDailyExpenses: async () => [
        { date: "2026-11-01", amount: 1200, version: 1, updatedAt: "", updatedByName: null },
      ],
      sumDailyExpensesByMonth: async () => [{ month: "2026-11", total: 1200, enteredDays: 1 }],
    };

    test("支出の記録が無い月は、レビューを作れない", async () => {
      const state = await reviewOf(emptyRepository);
      expect(state).toMatchObject({
        review: null,
        canGenerate: false,
        isStale: false,
        generator: "gemini",
        inProgress: false,
        remainingToday: 10,
      });
    });

    test("記録があれば作れる。足りない記録と、きょうの残り回数を伝える", async () => {
      const state = await reviewOf({
        ...withExpenses,
        countReviewGenerationsSince: async () => 4,
      });
      expect(state.canGenerate).toBe(true);
      expect(state.missing).toContain("日別の支出があと29日分");
      expect(state.remainingToday).toBe(6);
    });

    test("作ったあとに記録が変わったレビューは「古い」と分かる", async () => {
      const stored = {
        month: "2026-11",
        content: {
          headline: "見出し",
          summary: "まとめ",
          observations: [],
          appreciations: [],
          questions: ["問い"],
          lookingAhead: null,
        },
        facts: {} as never,
        inputHash: "old-hash",
        model: "gemini-4-carbon",
        generatedAt: "2026-12-01T00:00:00.000Z",
        generatedByName: "たろう",
      };
      const stale = await reviewOf({ ...withExpenses, findReview: async () => stored });
      expect(stale.isStale).toBe(true);
      expect(stale.staleReason).toBe("records");
      expect(stale.review).toMatchObject({
        model: "gemini-4-carbon",
        generatedByName: "たろう",
      });
      expect(stale.review).not.toHaveProperty("inputHash");

      // 同じ材料から作ったハッシュなら「最新」
      const { ReviewFactsService } = await import("./review-facts-service");
      const { inputHash, olderPremisesHashes } = await new ReviewFactsService(
        withExpenses,
        clock,
      ).build("2026-11");
      const fresh = await reviewOf({
        ...withExpenses,
        findReview: async () => ({ ...stored, inputHash }),
      });
      expect(fresh.isStale).toBe(false);
      expect(fresh.staleReason).toBeNull();

      // 記録は同じで、数字の前提を見直す前に作ったレビューは「前提が新しくなった」として作り直せる
      const beforePremises = await reviewOf({
        ...withExpenses,
        findReview: async () => ({ ...stored, inputHash: olderPremisesHashes[0]! }),
      });
      expect(beforePremises.isStale).toBe(true);
      expect(beforePremises.staleReason).toBe("premises");
    });

    test("未設定のときは generator が none になる", async () => {
      const state = (
        await new HouseholdQueryBusImpl(emptyRepository, clock).execute(
          { queryType: HouseholdQueryType.GetMonthlyReview, month: "2026-11" },
          createProtectedContext("u"),
        )
      )._unsafeUnwrap();
      expect(state.generator).toBe("none");
    });
  });

  test("記録の書き出しは、期間の月をすべて並べ、口座の名前を含めない", async () => {
    const bus = new HouseholdQueryBusImpl(
      {
        ...emptyRepository,
        listDailyExpenses: async (from, to) => {
          expect([from, to]).toEqual(["2026-10-01", "2026-12-31"]);
          return [];
        },
        listMemos: async () => [
          {
            month: "2026-11",
            body: "旅行",
            version: 1,
            updatedAt: "2026-11-30T00:00:00Z",
            updatedByName: "たろう",
          },
        ],
      },
      clock,
    );
    const result = (
      await bus.execute(
        { queryType: HouseholdQueryType.GetRecordExport, fromMonth: "2026-10", toMonth: "2026-12" },
        createProtectedContext("u"),
      )
    )._unsafeUnwrap();
    expect(result.months.map((m) => m.summary.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(result.months[1]!.memo).toBe("旅行");
    expect(result.accountKinds).toEqual(["main", "savings"]);
    const json = JSON.stringify(result);
    expect(json).not.toContain("たろう");
    expect(json).not.toContain("貯蓄用");
  });

  test("いちばん古い記録の月を返す", async () => {
    const bus = new HouseholdQueryBusImpl(
      { ...emptyRepository, findFirstRecordedMonth: async () => "2024-01" },
      clock,
    );
    const result = await bus.execute(
      { queryType: HouseholdQueryType.GetFirstRecordedMonth },
      createProtectedContext("u"),
    );
    expect(result._unsafeUnwrap()).toEqual({ month: "2024-01" });
  });
});
