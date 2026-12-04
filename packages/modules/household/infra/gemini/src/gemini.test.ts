import type { ReviewFactsDto } from "@contracts/household-public";
import { ReviewContentSchema } from "@contracts/household-public";
import { findUngroundedFigures, type ReviewWriterInput } from "@modules/household-write-model";
import { describe, expect, test, vi } from "vitest";

import { GeminiReviewWriter, parseJsonText } from "./gemini-review-writer";
import { buildUserPrompt, renderFacts, SYSTEM_INSTRUCTION } from "./prompt";
import { SampleReviewWriter } from "./sample-review-writer";

const facts: ReviewFactsDto = {
  month: "2026-11",
  isClosed: true,
  completeness: {
    daysInMonth: 30,
    dailyEnteredDays: 30,
    categoryEnteredCount: 2,
    categoryExpectedCount: 2,
    hasIncome: true,
    hasMonthEndAssets: true,
    difference: 0,
  },
  totals: { month: "2026-11", income: 200_000, expense: 356_000, balance: -156_000 },
  previousMonth: { month: "2026-10", income: 200_000, expense: 50_000, balance: 150_000 },
  sameMonthLastYear: null,
  history: {
    months: [
      { month: "2026-10", income: 200_000, expense: 50_000, balance: 150_000, assetsTotal: null },
    ],
    typicalExpense: 50_000,
    typicalIncome: 200_000,
    expenseRank: { rank: 1, of: 7 },
  },
  spending: {
    everydayTotal: 56_000,
    everydayTypical: 50_000,
    everydayDiff: 6_000,
    occasionalTotal: 300_000,
    occasionalCategoryNames: ["結婚式関連"],
    basisMonths: 6,
  },
  categories: [
    {
      name: "食費",
      amount: 56_000,
      sharePercent: 16,
      previousAmount: 50_000,
      lastYearAmount: null,
      typicalAmount: 50_000,
      diffFromTypical: 6_000,
      recordedMonths: 6,
      spentMonths: 6,
      kind: "everyday",
      streak: { direction: "up", months: 3 },
      isHighestInPeriod: true,
    },
    {
      name: "結婚式関連",
      amount: 300_000,
      sharePercent: 84,
      previousAmount: 0,
      lastYearAmount: null,
      typicalAmount: 0,
      diffFromTypical: 300_000,
      recordedMonths: 6,
      spentMonths: 0,
      kind: "occasional",
      streak: null,
      isHighestInPeriod: true,
    },
  ],
  daily: {
    enteredDays: 30,
    noSpendDays: 1,
    averagePerDay: 11_867,
    topDays: [{ date: "2026-11-14", weekday: "土", amount: 300_000, sharePercent: 84 }],
    weekend: { days: 9, total: 314_000, averagePerDay: 34_889 },
    weekday: { days: 21, total: 42_000, averagePerDay: 2_000 },
    firstHalfTotal: 326_000,
    secondHalfTotal: 30_000,
  },
  assets: {
    monthEndTotal: 1_350_000,
    change: -150_000,
    gapFromBalance: 6_000,
    accounts: [
      { kind: "main", monthEnd: 300_000, change: -200_000 },
      { kind: "savings", monthEnd: 1_050_000, change: 50_000 },
    ],
    changeOverHalfYear: null,
    changeOverYear: null,
  },
  memo: "結婚式の前撮り費用を支払った",
  pastMemos: [{ month: "2026-08", body: "エアコンをよく使った" }],
};

const input: ReviewWriterInput = { facts, previous: null, feedback: null };

const valid = {
  headline: "結婚式の準備が進んだ月",
  summary: "ふだんの支出は56,000円でした。",
  observations: [{ topic: "special", title: "前撮り", body: "結婚式関連に300,000円。" }],
  appreciations: [],
  questions: ["前撮りはどうでしたか？"],
  lookingAhead: null,
};

function geminiResponse(text: string, extra: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
      usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 300, thoughtsTokenCount: 500 },
      ...extra,
    }),
    { status: 200 },
  );
}

describe("renderFacts / buildUserPrompt", () => {
  test("金額は画面と同じ表記で、ふだん / この月ならではを分けて渡す", () => {
    const text = renderFacts(facts);
    expect(text).toContain("# 2026年11月の家計の資料");
    expect(text).toContain("入金 200,000円 / 支出 356,000円 / 収支 156,000円のマイナス");
    expect(text).toContain("ふだんの支出の合計: 56,000円");
    expect(text).toContain("この月ならではの支出の合計: 300,000円（結婚式関連）");
    expect(text).toContain("3か月続けて増加");
    expect(text).toContain("11月14日(土) 300,000円（月の支出の84%）");
    expect(text).toContain("前月末から: 150,000円 減った");
    expect(text).toContain("<memo>\n結婚式の前撮り費用を支払った\n</memo>");
  });

  test("利用者や口座を特定する情報は含めない", () => {
    const text = renderFacts(facts);
    expect(text).toContain("ふだん使いの口座");
    expect(text).not.toMatch(/サンプル銀行|@|たろう|はなこ/);
  });

  test("未入力は 0円と書かない", () => {
    const text = renderFacts({
      ...facts,
      totals: { month: "2026-11", income: null, expense: null, balance: null },
      spending: null,
      daily: null,
    });
    expect(text).toContain("入金 未入力 / 支出 未入力 / 収支 不明");
    expect(text).toContain("「いつもより」という比較はしないこと");
  });

  test("先月のレビューの要点と、書き直しの指示を付ける", () => {
    const prompt = buildUserPrompt({
      facts,
      previous: { month: "2026-10", headline: "落ち着いた月", questions: ["旅行はどうする？"] },
      feedback: "資料に無い数値がありました",
    });
    expect(prompt).toContain("先月（2026年10月）のレビューの要点");
    expect(prompt).toContain("旅行はどうする？");
    expect(prompt).toContain("# 書き直しのお願い\n資料に無い数値がありました");
  });

  test("節約を強制しない・数値を計算しないことを指示している", () => {
    expect(SYSTEM_INSTRUCTION).toContain("節約を勧めない");
    expect(SYSTEM_INSTRUCTION).toContain("自分で計算しない");
  });
});

describe("parseJsonText", () => {
  test("コードブロックで囲まれていても読める。JSON でなければ undefined", () => {
    expect(parseJsonText('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonText(' {"a":1} ')).toEqual({ a: 1 });
    expect(parseJsonText("すみません")).toBeUndefined();
  });
});

describe("GeminiReviewWriter", () => {
  test("API キーはヘッダで送り、URL には載せない。返ってきた JSON と利用量を返す", async () => {
    const fetchFn = vi.fn(async () => geminiResponse(JSON.stringify(valid)));
    const writer = new GeminiReviewWriter({ apiKey: "secret-key", fetch: fetchFn });
    const result = await writer.write(input);

    expect(result).toEqual({
      ok: true,
      content: valid,
      usage: { model: "gemini-4-carbon", inputTokens: 1200, outputTokens: 800 },
    });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent",
    );
    expect(url).not.toContain("secret-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("secret-key");
    const body = JSON.parse(init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe(SYSTEM_INSTRUCTION);
    expect(body.contents[0].parts[0].text).toContain("2026年11月の家計の資料");
  });

  test("出力形式の指定が受け付けられなければ（400）、別の指定に切り替えて覚えておく", async () => {
    const bodies: Record<string, unknown>[] = [];
    const fetchFn = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(init!.body as string);
      bodies.push(body);
      return body.generationConfig?.responseFormat
        ? new Response("{}", { status: 400 })
        : geminiResponse(JSON.stringify(valid));
    });
    const writer = new GeminiReviewWriter({ apiKey: "k", fetch: fetchFn as typeof fetch });

    expect((await writer.write(input)).ok).toBe(true);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]!.generationConfig).toHaveProperty("responseJsonSchema");
    expect(bodies[1]!.generationConfig).toMatchObject({
      thinkingConfig: { thinkingLevel: "low" },
    });

    // 2回目からは、うまくいった指定で始める
    expect((await writer.write(input)).ok).toBe(true);
    expect(bodies).toHaveLength(3);
  });

  test.each([
    [429, "rate-limited"],
    [500, "unavailable"],
    [403, "unavailable"],
  ])("HTTP %i は %s として返す", async (status, reason) => {
    const writer = new GeminiReviewWriter({
      apiKey: "k",
      fetch: async () => new Response("{}", { status }),
    });
    expect(await writer.write(input)).toEqual({ ok: false, reason, usage: null });
  });

  test("安全フィルタで止められたら blocked、JSON でなければ invalid-response", async () => {
    const blocked = new GeminiReviewWriter({
      apiKey: "k",
      fetch: async () => geminiResponse("", { promptFeedback: { blockReason: "SAFETY" } }),
    });
    expect(await blocked.write(input)).toMatchObject({ ok: false, reason: "blocked" });

    const broken = new GeminiReviewWriter({
      apiKey: "k",
      fetch: async () => geminiResponse("こんにちは"),
    });
    expect(await broken.write(input)).toMatchObject({
      ok: false,
      reason: "invalid-response",
      usage: { inputTokens: 1200 },
    });
  });

  test("時間切れは timeout として返す", async () => {
    const writer = new GeminiReviewWriter({
      apiKey: "k",
      timeoutMs: 10,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
        }),
    });
    expect(await writer.write(input)).toEqual({ ok: false, reason: "timeout", usage: null });
  });

  test("モデルを指定できる", async () => {
    const fetchFn = vi.fn(async () => geminiResponse(JSON.stringify(valid)));
    await new GeminiReviewWriter({ apiKey: "k", model: "gemini-x", fetch: fetchFn }).write(input);
    expect((fetchFn.mock.calls[0] as unknown as [string])[0]).toContain("/models/gemini-x:");
  });
});

describe("SampleReviewWriter", () => {
  test("形式を満たし、事実にある数値だけを使う", async () => {
    const result = await new SampleReviewWriter().write(input);
    if (!result.ok) throw new Error("unexpected");
    const content = ReviewContentSchema.parse(result.content);
    expect(content.headline).toContain("サンプル");
    expect(findUngroundedFigures(content, facts)).toEqual([]);
  });
});
