import {
  HouseholdCommandType,
  REVIEW_DAILY_LIMIT,
  type ReviewContentDto,
  type ReviewFactsDto,
} from "@contracts/household-public";
import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import type {
  ReviewWriter,
  ReviewWriterInput,
  ReviewWriterResult,
} from "@modules/household-write-model";
import { beforeEach, describe, expect, test } from "vitest";

import { HouseholdCommandBusImpl } from "../household-command-bus-impl";
import { InMemoryHouseholdWriteRepository } from "../testing/in-memory-repository";
import { InMemoryMonthlyReviewRepository } from "../testing/in-memory-review-repository";

// 2026-12-04 12:00 (JST)
const clock = () => new Date("2026-12-04T03:00:00Z");
const taro = createProtectedContext("user-taro");

const facts = {
  month: "2026-11",
  totals: { month: "2026-11", income: 200_000, expense: 150_000, balance: 50_000 },
  categories: [{ name: "食費", amount: 40_000 }],
  memo: null,
  pastMemos: [],
} as unknown as ReviewFactsDto;

const good: ReviewContentDto = {
  headline: "落ち着いた月",
  summary: "支出は150,000円でした。",
  observations: [{ topic: "everyday", title: "食費", body: "食費は40,000円でした。" }],
  appreciations: [],
  questions: ["来月はどう過ごしたいですか？"],
  lookingAhead: null,
};

const usage = { model: "test-model", inputTokens: 100, outputTokens: 50 };
const okResult = (content: unknown): ReviewWriterResult => ({ ok: true, content, usage });

class FakeWriter implements ReviewWriter {
  readonly inputs: ReviewWriterInput[] = [];
  constructor(private readonly results: ReviewWriterResult[]) {}
  async write(input: ReviewWriterInput) {
    this.inputs.push(input);
    const result = this.results.shift();
    if (!result) throw new Error("unexpected call");
    return result;
  }
}

let reviews: InMemoryMonthlyReviewRepository;
let inputHash: string;
let currentFacts: ReviewFactsDto;

function busWith(writer: ReviewWriter | null) {
  return new HouseholdCommandBusImpl(new InMemoryHouseholdWriteRepository(), clock, {
    repository: reviews,
    facts: { build: async () => ({ facts: currentFacts, inputHash }) },
    writer,
  });
}

const generate = (month = "2026-11") => ({
  commandType: HouseholdCommandType.GenerateMonthlyReview as const,
  month,
});

beforeEach(() => {
  reviews = new InMemoryMonthlyReviewRepository();
  inputHash = "hash-1";
  currentFacts = facts;
});

describe("AI 家計レビューの作成", () => {
  test("作ったレビューを、事実・材料のハッシュ・モデル名と一緒に保存する", async () => {
    const writer = new FakeWriter([okResult(good)]);
    const result = await busWith(writer).execute(generate(), taro);

    expect(result.isOk()).toBe(true);
    expect(reviews.reviews.get("2026-11")).toMatchObject({
      content: good,
      facts,
      inputHash: "hash-1",
      model: "test-model",
      generatedBy: "user-taro",
    });
    expect(reviews.generations).toMatchObject([
      { month: "2026-11", status: "succeeded", inputTokens: 100, outputTokens: 50 },
    ]);
    expect(writer.inputs[0]).toMatchObject({ previous: null, feedback: null });
  });

  test("前の月のレビューがあれば、見出しと問いかけを続きの材料として渡す", async () => {
    reviews.reviews.set("2026-10", {
      month: "2026-10",
      content: { ...good, headline: "10月の見出し", questions: ["10月の問い"] },
      facts,
      inputHash: "x",
      model: "m",
      generatedBy: "u",
    });
    const writer = new FakeWriter([okResult(good)]);
    await busWith(writer).execute(generate(), taro);
    expect(writer.inputs[0]!.previous).toEqual({
      month: "2026-10",
      headline: "10月の見出し",
      questions: ["10月の問い"],
    });
  });

  test("未ログイン・未設定・未来の月・支出の記録が無い月は、AI を呼ばない", async () => {
    const writer = new FakeWriter([]);
    expect(
      (await busWith(writer).execute(generate(), createPublicContext()))._unsafeUnwrapErr().tag,
    ).toBe("HouseholdUnauthorized");
    expect((await busWith(null).execute(generate(), taro))._unsafeUnwrapErr().tag).toBe(
      "HouseholdReviewUnavailable",
    );
    expect((await busWith(writer).execute(generate("2027-01"), taro))._unsafeUnwrapErr().tag).toBe(
      "HouseholdValidation",
    );

    currentFacts = {
      ...facts,
      totals: { ...facts.totals, expense: null },
      categories: [],
    } as ReviewFactsDto;
    expect((await busWith(writer).execute(generate(), taro))._unsafeUnwrapErr().tag).toBe(
      "HouseholdValidation",
    );
    expect(writer.inputs).toHaveLength(0);
    expect(reviews.generations).toHaveLength(0);
  });

  test("記録が変わっていなければ作り直さない。変わっていれば置き換える", async () => {
    await busWith(new FakeWriter([okResult(good)])).execute(generate(), taro);

    const unchanged = new FakeWriter([]);
    const refused = await busWith(unchanged).execute(generate(), taro);
    expect(refused._unsafeUnwrapErr().message).toContain("変わっていない");
    expect(unchanged.inputs).toHaveLength(0);

    inputHash = "hash-2";
    const replaced = { ...good, headline: "作り直した見出し" };
    const result = await busWith(new FakeWriter([okResult(replaced)])).execute(generate(), taro);
    expect(result.isOk()).toBe(true);
    expect(reviews.reviews.get("2026-11")).toMatchObject({
      inputHash: "hash-2",
      content: { headline: "作り直した見出し" },
    });
  });

  test("1日の上限を超えたら AI を呼ばない", async () => {
    for (let i = 0; i < REVIEW_DAILY_LIMIT; i += 1) {
      reviews.generations.push({
        id: `g${i}`,
        month: "2026-01",
        status: "succeeded",
        startedAt: "2026-12-04T00:00:00.000Z",
        errorCode: null,
        model: null,
        inputTokens: null,
        outputTokens: null,
      });
    }
    const writer = new FakeWriter([]);
    const result = await busWith(writer).execute(generate(), taro);
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdReviewLimit");
    expect(writer.inputs).toHaveLength(0);
  });

  test("同じ月を相手が作成中なら AI を呼ばない。止まったままの作成は10分で無効になる", async () => {
    const running = (startedAt: string) =>
      reviews.generations.push({
        id: `running-${startedAt}`,
        month: "2026-11",
        status: "running",
        startedAt,
        errorCode: null,
        model: null,
        inputTokens: null,
        outputTokens: null,
      });

    running("2026-12-04T02:59:00.000Z");
    const blocked = new FakeWriter([]);
    const result = await busWith(blocked).execute(generate(), taro);
    expect(result._unsafeUnwrapErr().message).toContain("作成中");
    expect(blocked.inputs).toHaveLength(0);

    reviews.generations.length = 0;
    running("2026-12-04T02:45:00.000Z");
    const retried = await busWith(new FakeWriter([okResult(good)])).execute(generate(), taro);
    expect(retried.isOk()).toBe(true);
    expect(reviews.generations.map((g) => g.status)).toEqual(["failed", "succeeded"]);
  });

  test("事実に無い数値が含まれていたら、1回だけ書き直させる", async () => {
    const wrong = { ...good, summary: "支出は180,000円でした。" };
    const writer = new FakeWriter([okResult(wrong), okResult(good)]);
    const result = await busWith(writer).execute(generate(), taro);

    expect(result.isOk()).toBe(true);
    expect(writer.inputs[1]!.feedback).toContain("180,000円");
    expect(reviews.reviews.get("2026-11")!.content).toEqual(good);
    // 2回分の利用量を記録する
    expect(reviews.generations[0]).toMatchObject({ inputTokens: 200, outputTokens: 100 });
  });

  test("書き直しても数値が合わなければ保存しない", async () => {
    const wrong = { ...good, summary: "支出は180,000円でした。" };
    const writer = new FakeWriter([okResult(wrong), okResult(wrong)]);
    const result = await busWith(writer).execute(generate(), taro);

    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdReviewGeneration");
    expect(writer.inputs).toHaveLength(2);
    expect(reviews.reviews.size).toBe(0);
    expect(reviews.generations).toMatchObject([
      { status: "failed", errorCode: "ungrounded-figures" },
    ]);
  });

  test("形式が違う出力は保存しない", async () => {
    const writer = new FakeWriter([okResult({ headline: "" }), okResult("text")]);
    const result = await busWith(writer).execute(generate(), taro);
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdReviewGeneration");
    expect(writer.inputs[1]!.feedback).toContain("形式");
    expect(reviews.generations).toMatchObject([{ status: "failed", errorCode: "invalid-format" }]);
  });

  test("AI サービスの失敗は書き直さず、理由を記録して伝える", async () => {
    const writer = new FakeWriter([{ ok: false, reason: "rate-limited", usage: null }]);
    const result = await busWith(writer).execute(generate(), taro);
    expect(result._unsafeUnwrapErr().message).toContain("混み合っている");
    expect(writer.inputs).toHaveLength(1);
    expect(reviews.generations).toMatchObject([{ status: "failed", errorCode: "rate-limited" }]);
    // 失敗のあとは、すぐにやり直せる（作成中のまま残らない）
    const retried = await busWith(new FakeWriter([okResult(good)])).execute(generate(), taro);
    expect(retried.isOk()).toBe(true);
  });

  test("想定外の例外でも、作成中のまま残さない", async () => {
    const writer: ReviewWriter = {
      write: async () => {
        throw new Error("boom");
      },
    };
    await expect(busWith(writer).execute(generate(), taro)).rejects.toThrow("boom");
    expect(reviews.generations).toMatchObject([{ status: "failed", errorCode: "unexpected" }]);
  });
});
