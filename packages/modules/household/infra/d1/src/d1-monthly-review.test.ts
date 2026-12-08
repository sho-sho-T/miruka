import { HouseholdCommandType, HouseholdQueryType } from "@contracts/household-public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import { HouseholdQueryBusImpl, ReviewFactsService } from "@modules/household-read-application";
import { HouseholdCommandBusImpl } from "@modules/household-write-application";
import type { ReviewWriter } from "@modules/household-write-model";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { D1HouseholdReadRepository } from "./d1-household-read-repository";
import { D1HouseholdWriteRepository } from "./d1-household-write-repository";
import { D1MonthlyReviewRepository } from "./d1-monthly-review-repository";
import { clearHouseholdData, createTestDatabase, type TestDatabase } from "./testing/d1";

// 2027-01-10 12:00 (JST)
const clock = () => new Date("2027-01-10T03:00:00Z");
const taro = createProtectedContext("u-taro");
const hanako = createProtectedContext("u-hanako");

const content = (headline: string) => ({
  headline,
  summary: "まとめ",
  observations: [{ topic: "everyday" as const, title: "題", body: "本文" }],
  appreciations: [],
  questions: ["問い"],
  lookingAhead: null,
});

let database: TestDatabase;
let reviews: D1MonthlyReviewRepository;
let queries: HouseholdQueryBusImpl;
let calls: number;
let headline: string;

const writer: ReviewWriter = {
  write: async () => {
    calls += 1;
    return {
      ok: true,
      content: content(headline),
      usage: { model: "test-model", inputTokens: 10, outputTokens: 20 },
    };
  },
};

function commands() {
  const read = new D1HouseholdReadRepository(database.db);
  return new HouseholdCommandBusImpl(new D1HouseholdWriteRepository(database.db), clock, {
    repository: reviews,
    facts: new ReviewFactsService(read, clock),
    writer,
  });
}

const generate = (month: string) => ({
  commandType: HouseholdCommandType.GenerateMonthlyReview as const,
  month,
});

const reviewOf = async (month: string) =>
  (
    await queries.execute({ queryType: HouseholdQueryType.GetMonthlyReview, month }, taro)
  )._unsafeUnwrap();

beforeAll(async () => {
  database = await createTestDatabase();
  reviews = new D1MonthlyReviewRepository(database.db);
  queries = new HouseholdQueryBusImpl(new D1HouseholdReadRepository(database.db), clock, {
    reviewGenerator: "gemini",
  });
});

afterAll(async () => {
  await database.dispose();
});

beforeEach(async () => {
  await clearHouseholdData(database.d1);
  calls = 0;
  headline = "最初の見出し";
  await commands().execute(
    {
      commandType: HouseholdCommandType.SaveDailyExpenses,
      month: "2026-12",
      entries: [{ date: "2026-12-01", amount: 1200, expectedVersion: null }],
    },
    taro,
  );
});

describe("AI 家計レビュー（D1）", () => {
  test("作成 → 保存 → 読み出し。作った人と日時が分かる", async () => {
    expect((await commands().execute(generate("2026-12"), hanako)).isOk()).toBe(true);

    const state = await reviewOf("2026-12");
    expect(state.review).toMatchObject({
      month: "2026-12",
      content: content("最初の見出し"),
      model: "test-model",
      generatedAt: "2027-01-10T03:00:00.000Z",
      generatedByName: "はなこ",
    });
    expect(state.review!.facts.totals.expense).toBe(1200);
    expect(state.isStale).toBe(false);
    expect(state.remainingToday).toBe(9);

    const index = (
      await queries.execute({ queryType: HouseholdQueryType.ListMonthlyReviews }, taro)
    )._unsafeUnwrap();
    expect(index).toEqual([
      {
        month: "2026-12",
        headline: "最初の見出し",
        generatedAt: "2027-01-10T03:00:00.000Z",
        // 過去の記録が3か月未満なので、ふだん / ならではには分けられない
        expense: 1200,
        everydayTotal: null,
        occasionalTotal: null,
      },
    ]);
  });

  test("記録が変わっていなければ AI を呼ばず、メモが変わると作り直せる（置き換え）", async () => {
    await commands().execute(generate("2026-12"), taro);
    const refused = await commands().execute(generate("2026-12"), taro);
    expect(refused._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
    expect(calls).toBe(1);

    await commands().execute(
      {
        commandType: HouseholdCommandType.SaveMonthlyMemo,
        month: "2026-12",
        body: "テーブルを買った",
        expectedVersion: null,
      },
      taro,
    );
    expect((await reviewOf("2026-12")).isStale).toBe(true);

    headline = "作り直した見出し";
    expect((await commands().execute(generate("2026-12"), taro)).isOk()).toBe(true);
    const state = await reviewOf("2026-12");
    expect(state.review!.content.headline).toBe("作り直した見出し");
    expect(state.review!.facts.memo).toBe("テーブルを買った");
    expect(state.isStale).toBe(false);

    const rows = await database.d1
      .prepare("SELECT version FROM monthly_reviews WHERE year_month = '2026-12'")
      .all<{ version: number }>();
    expect(rows.results).toEqual([{ version: 2 }]);
  });

  test("同じ月の「作成中」は DB の制約で1件だけ。別の月は同時に作れる", async () => {
    const start = (id: string, month: string, startedAt = "2027-01-10T03:00:00.000Z") =>
      reviews.startGeneration({
        id,
        month,
        startedAt,
        startedBy: "u-taro",
        staleBefore: "2027-01-10T02:57:00.000Z",
      });

    expect(await start("g1", "2026-12")).toBe(true);
    expect(await start("g2", "2026-12")).toBe(false);
    expect(await start("g3", "2026-11")).toBe(true);
    expect((await reviewOf("2026-12")).inProgress).toBe(true);

    await expect(
      database.d1
        .prepare(
          "INSERT INTO review_generations (id, year_month, status, started_at, started_by) VALUES ('x', '2026-12', 'running', '2027-01-10', 'u-taro')",
        )
        .run(),
    ).rejects.toThrow(/UNIQUE/i);

    // 終わったあとは、また始められる
    await reviews.failGeneration("g1", {
      finishedAt: "2027-01-10T03:00:10.000Z",
      errorCode: "timeout",
      model: null,
      inputTokens: null,
      outputTokens: null,
    });
    expect((await reviewOf("2026-12")).inProgress).toBe(false);
    expect(await start("g4", "2026-12")).toBe(true);
  });

  test("止まったままの「作成中」は、時間がたてば失敗扱いにして始め直せる", async () => {
    await database.d1
      .prepare(
        "INSERT INTO review_generations (id, year_month, status, started_at, started_by) VALUES ('old', '2026-12', 'running', '2027-01-10T02:00:00.000Z', 'u-taro')",
      )
      .run();
    expect((await reviewOf("2026-12")).inProgress).toBe(false);
    expect((await commands().execute(generate("2026-12"), taro)).isOk()).toBe(true);

    const rows = await database.d1
      .prepare("SELECT id, status, error_code FROM review_generations ORDER BY started_at")
      .all<{ id: string; status: string; error_code: string | null }>();
    expect(rows.results.map((r) => [r.status, r.error_code])).toEqual([
      ["failed", "abandoned"],
      ["succeeded", null],
    ]);
  });

  test("作成の履歴に、利用量（トークン数）が残る", async () => {
    await commands().execute(generate("2026-12"), taro);
    const rows = await database.d1
      .prepare("SELECT status, model, input_tokens, output_tokens FROM review_generations")
      .all();
    expect(rows.results).toEqual([
      { status: "succeeded", model: "test-model", input_tokens: 10, output_tokens: 20 },
    ]);
  });
});
