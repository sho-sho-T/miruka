import type {
  AssetTrendDto,
  CategoryBreakdownItemDto,
  DailyExpenseDto,
  MonthEndBalanceDto,
  MonthSummaryDto,
} from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import {
  buildRecordSteps,
  buildTalkPrompts,
  formatRelativeDay,
  greeting,
  recentActivity,
  spendingPace,
} from "./insights";

const audit = { version: 1, updatedAt: "2026-12-02T03:00:00.000Z", updatedByName: "はなこ" };

function daily(date: string, amount: number, extra: Partial<DailyExpenseDto> = {}) {
  return { date, amount, ...audit, ...extra } satisfies DailyExpenseDto;
}

function days(month: string, count: number, amount: number) {
  return Array.from({ length: count }, (_, i) =>
    daily(`${month}-${String(i + 1).padStart(2, "0")}`, amount),
  );
}

function summary(extra: Partial<MonthSummaryDto> = {}): MonthSummaryDto {
  return {
    month: "2026-11",
    income: null,
    expense: null,
    balance: null,
    daysInMonth: 30,
    dailyEnteredDays: 0,
    dailyExpectedDays: 30,
    categoryTotal: null,
    categoryEnteredCount: 0,
    categoryExpectedCount: 15,
    difference: null,
    status: "empty",
    isClosed: true,
    isFinal: false,
    ...extra,
  };
}

function monthEnd(extra: Partial<MonthEndBalanceDto> = {}): MonthEndBalanceDto {
  return { month: "2026-11", balances: [], total: null, change: null, ...extra };
}

function since(startMonth: string, change: number | null, months: number) {
  return change === null
    ? null
    : { startMonth, startTotal: 1_000_000, change, changePerMonth: Math.round(change / months) };
}

function trend(halfYearChange: number | null, yearChange: number | null = null): AssetTrendDto {
  return {
    endMonth: "2026-11",
    endTotal: 1_000_000,
    halfYear: since("2026-05", halfYearChange, 6),
    year: since("2025-11", yearChange, 12),
  };
}

function category(
  name: string,
  amount: number | null,
  previousAmount: number | null,
): CategoryBreakdownItemDto {
  return { categoryId: name, name, isActive: true, amount, previousAmount, share: null };
}

describe("あいさつ", () => {
  test("日本時間の時刻で切り替わる", () => {
    expect(greeting(new Date("2026-12-02T22:30:00Z"))).toBe("おはようございます"); // 7:30 JST
    expect(greeting(new Date("2026-12-02T04:00:00Z"))).toBe("こんにちは"); // 13:00 JST
    expect(greeting(new Date("2026-12-02T12:00:00Z"))).toBe("こんばんは"); // 21:00 JST
  });
});

describe("支出のペース", () => {
  test("前月の同じ日までの合計と比べる", () => {
    const pace = spendingPace(
      [daily("2026-12-01", 1000), daily("2026-12-08", 2000)],
      [...days("2026-11", 8, 500), daily("2026-11-09", 9000)],
    );
    expect(pace).toEqual({ day: 8, current: 3000, previous: 4000, diff: -1000 });
  });

  test("前月の同じ期間に未入力の日があれば比べない", () => {
    expect(
      spendingPace(
        [daily("2026-12-01", 1000), daily("2026-12-08", 2000)],
        [daily("2026-11-02", 500)],
      ),
    ).toBeNull();
  });

  test("月初の1週間は、引き落とし日のずれで振れやすいので比べない", () => {
    expect(spendingPace([daily("2026-12-02", 128000)], days("2026-11", 30, 500))).toBeNull();
  });

  test("今月の入力が無ければ比べない", () => {
    expect(spendingPace([], [daily("2026-11-01", 500)])).toBeNull();
  });

  test("31日まである月を、30日までの前月と比べられる", () => {
    const pace = spendingPace([daily("2026-12-31", 5000)], days("2026-11", 30, 100));
    expect(pace?.previous).toBe(3000);
  });
});

describe("記録の進み具合", () => {
  test("月の途中は、カテゴリ別と月末残高を「あとで」扱いにする", () => {
    const steps = buildRecordSteps(
      summary({ isClosed: false, dailyEnteredDays: 2, dailyExpectedDays: 3 }),
      monthEnd(),
    );
    expect(steps.map((s) => [s.key, s.done, s.later])).toEqual([
      ["daily", false, false],
      ["category", false, true],
      ["income", false, false],
      ["balance", false, true],
    ]);
    expect(steps[0]!.detail).toBe("2/3日・あと1日分");
  });

  test("すべて揃うと全部 done になる", () => {
    const steps = buildRecordSteps(
      summary({
        dailyEnteredDays: 30,
        categoryEnteredCount: 15,
        income: 360000,
        expense: 300000,
        categoryTotal: 300000,
        difference: 0,
      }),
      monthEnd({ total: 2_000_000 }),
    );
    expect(steps.every((s) => s.done)).toBe(true);
  });

  test("終わった月で合計がずれていれば、確認の項目を足す", () => {
    const steps = buildRecordSteps(summary({ difference: -1200 }), monthEnd());
    expect(steps.at(-1)).toMatchObject({ key: "difference", detail: "1,200円のずれがあります" });
  });
});

describe("話すきっかけ", () => {
  const base = { memo: null, summary: summary() };

  test("データが無ければ何も出さない", () => {
    expect(buildTalkPrompts({ ...base, breakdown: [] }, null)).toEqual([]);
  });

  test("資産の増減・特別な出費・増えたカテゴリを最大3つ", () => {
    const prompts = buildTalkPrompts(
      {
        ...base,
        breakdown: [
          category("旅行", 86000, 0),
          category("外食費", 18900, 13600),
          category("趣味・娯楽", 7900, 14000),
          category("食費", 57100, 59900),
        ],
      },
      trend(64_000),
    );
    expect(prompts.map((p) => p.kind)).toEqual(["assets-up", "special", "more"]);
    expect(prompts[0]!.title).toBe("共通資産はこの半年で 64,000円 増えました");
    expect(prompts[1]!.title).toBe("旅行に 86,000円");
    expect(prompts[2]!.title).toBe("外食費が先月より 5,300円 多め");
  });

  test("資産が減った月も責めない言い方にする", () => {
    const [prompt] = buildTalkPrompts({ ...base, breakdown: [] }, trend(-13_500));
    expect(prompt).toMatchObject({
      kind: "assets-down",
      title: "共通資産はこの半年で 13,500円 減りました",
    });
    expect(prompt!.body).not.toMatch(/使いすぎ|赤字|無駄/);
  });

  test("半年前の月末残高が無ければ、1年の動きで話す。どちらも無ければ資産の話題は出さない", () => {
    const [prompt] = buildTalkPrompts({ ...base, breakdown: [] }, trend(null, 240_000));
    expect(prompt!.title).toBe("共通資産はこの1年で 240,000円 増えました");
    expect(buildTalkPrompts({ ...base, breakdown: [] }, trend(null, null))).toEqual([]);
  });

  test("小さな変化は取り上げない", () => {
    expect(
      buildTalkPrompts({ ...base, breakdown: [category("食費", 50500, 50000)] }, null),
    ).toEqual([]);
  });
});

describe("最近の更新", () => {
  test("同じ人が同時に保存した日別支出を1件にまとめ、新しい順に並べる", () => {
    const items = recentActivity(
      {
        dailyExpenses: [
          daily("2026-12-01", 1000),
          daily("2026-12-02", 2000),
          daily("2026-12-03", 300, {
            updatedAt: "2026-12-03T09:00:00.000Z",
            updatedByName: "たろう",
          }),
        ],
        categoryExpenses: [],
        income: { month: "2026-12", amount: 1, ...audit, updatedAt: "2026-12-01T00:00:00.000Z" },
        memo: null,
      },
      { history: [] },
    );
    expect(items.map((i) => [i.who, i.what])).toEqual([
      ["たろう", "12/3(木)の支出"],
      ["はなこ", "日別の支出 2日分"],
      ["はなこ", "入金"],
    ]);
  });
});

describe("日付の言い方", () => {
  test("きょう・きのう・それ以前", () => {
    expect(formatRelativeDay("2026-12-03T05:05:00.000Z", "2026-12-03")).toBe("きょう 14:05");
    expect(formatRelativeDay("2026-12-02T05:05:00.000Z", "2026-12-03")).toBe("きのう");
    // 日本時間では 12/1 の 0:30
    expect(formatRelativeDay("2026-11-30T15:30:00.000Z", "2026-12-03")).toBe("12/1");
  });
});
