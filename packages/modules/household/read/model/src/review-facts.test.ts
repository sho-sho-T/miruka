import { datesOfMonth, monthRange, PREMISES_VERSION } from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import {
  buildReviewFacts,
  canGenerateReview,
  classifyCategory,
  detectStreak,
  hashReviewMaterial,
  median,
  reviewMissingNotes,
  type ReviewMaterial,
} from "./review-facts";

const categories = [
  { id: "food", name: "食費", sortOrder: 1, isActive: true, version: 1 },
  { id: "utilities", name: "水道光熱費", sortOrder: 2, isActive: true, version: 1 },
  { id: "wedding", name: "結婚式関連", sortOrder: 3, isActive: true, version: 1 },
];
const accounts = [
  { id: "main", kind: "main" as const },
  { id: "savings", kind: "savings" as const },
];

/** 2026-05〜2026-10 の6か月、食費 40,000円・光熱費 10,000円・結婚式 0円が続いたあとの 2026-11 */
function material(overrides: Partial<ReviewMaterial> = {}): ReviewMaterial {
  const past = monthRange("2026-10", 6);
  return {
    month: "2026-11",
    today: "2026-12-04",
    categories,
    accounts,
    dailyExpenses: datesOfMonth("2026-11").map((date) => ({
      date,
      amount: date === "2026-11-14" ? 300_000 : date.endsWith("-01") ? 0 : 2_000,
    })),
    dailyTotals: [
      ...past.map((month) => ({ month, total: 50_000, enteredDays: 30 })),
      { month: "2026-11", total: 356_000, enteredDays: 30 },
    ],
    categoryExpenses: [
      ...past.flatMap((month) => [
        { month, categoryId: "food", amount: 40_000 },
        { month, categoryId: "utilities", amount: 10_000 },
        { month, categoryId: "wedding", amount: 0 },
      ]),
      { month: "2026-11", categoryId: "food", amount: 44_000 },
      { month: "2026-11", categoryId: "utilities", amount: 12_000 },
      { month: "2026-11", categoryId: "wedding", amount: 300_000 },
    ],
    incomes: [...past, "2026-11"].map((month) => ({ month, amount: 200_000 })),
    memos: [
      { month: "2026-11", body: "結婚式の前撮り費用を支払った" },
      { month: "2026-08", body: "エアコンをよく使った" },
    ],
    balances: [
      { accountId: "main", date: "2026-10-31", amount: 500_000 },
      { accountId: "savings", date: "2026-10-31", amount: 1_000_000 },
      { accountId: "main", date: "2026-11-30", amount: 300_000 },
      { accountId: "savings", date: "2026-11-30", amount: 1_050_000 },
    ],
    ...overrides,
  };
}

describe("median", () => {
  test("奇数個は中央、偶数個は中央2つの平均、空は null", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 10])).toBe(3);
    expect(median([])).toBeNull();
  });
});

describe("classifyCategory", () => {
  test("記録が3か月未満なら判定しない", () => {
    expect(classifyCategory(2, 2)).toBe("unknown");
  });
  test("6割以上の月で支出があれば、ふだんの支出", () => {
    expect(classifyCategory(5, 3)).toBe("everyday");
    expect(classifyCategory(6, 3)).toBe("occasional");
    expect(classifyCategory(6, 0)).toBe("occasional");
  });
});

describe("detectStreak", () => {
  test("対象月まで3か月以上続けて増えていれば検出する", () => {
    expect(detectStreak([5, 1, 2, 3])).toEqual({ direction: "up", months: 3 });
    expect(detectStreak([9, 7, 5, 3])).toEqual({ direction: "down", months: 4 });
  });
  test("2か月だけ・途中に未入力・対象月が未入力なら検出しない", () => {
    expect(detectStreak([3, 1, 2])).toBeNull();
    expect(detectStreak([1, null, 2, 3])).toBeNull();
    expect(detectStreak([1, 2, 3, null])).toBeNull();
  });
});

describe("buildReviewFacts", () => {
  test("ふだんの支出と、その月ならではの支出を分ける", () => {
    const facts = buildReviewFacts(material());

    expect(facts.categories.map((c) => [c.name, c.kind])).toEqual([
      ["食費", "everyday"],
      ["水道光熱費", "everyday"],
      ["結婚式関連", "occasional"],
    ]);
    // 結婚式の 30万円は「この月ならでは」に入り、ふだんの支出は 56,000円（いつもは 50,000円）
    expect(facts.spending).toEqual({
      everydayTotal: 56_000,
      everydayTypical: 50_000,
      everydayDiff: 6_000,
      occasionalTotal: 300_000,
      occasionalCategoryNames: ["結婚式関連"],
      basisMonths: 6,
    });
    expect(facts.categories[0]).toMatchObject({
      typicalAmount: 40_000,
      diffFromTypical: 4_000,
      previousAmount: 40_000,
      isHighestInPeriod: true,
      sharePercent: 12,
    });
  });

  test("収支・過去との比較・支出の順位を出す", () => {
    const facts = buildReviewFacts(material());
    expect(facts.totals).toEqual({
      month: "2026-11",
      income: 200_000,
      expense: 356_000,
      balance: -156_000,
    });
    expect(facts.previousMonth.expense).toBe(50_000);
    expect(facts.sameMonthLastYear).toBeNull();
    expect(facts.history.months).toHaveLength(6);
    expect(facts.history.typicalExpense).toBe(50_000);
    expect(facts.history.expenseRank).toEqual({ rank: 1, of: 7 });
  });

  test("日々のリズム: 大きかった日・0円の日・土日と平日", () => {
    const daily = buildReviewFacts(material()).daily!;
    expect(daily.enteredDays).toBe(30);
    expect(daily.noSpendDays).toBe(1);
    expect(daily.topDays[0]).toEqual({
      date: "2026-11-14",
      weekday: "土",
      amount: 300_000,
      sharePercent: 84,
    });
    // 図に使う日別の記録は、日付順に全部持つ
    expect(daily.days).toHaveLength(30);
    expect(daily.days![0]).toEqual({ date: "2026-11-01", amount: 0 });
    expect(daily.days![13]).toEqual({ date: "2026-11-14", amount: 300_000 });
    // 2026年11月の土日は 9日（うち 1日(日) は 0円、14日(土) は 30万円）
    expect(daily.weekend).toEqual({ days: 9, total: 314_000, averagePerDay: 34_889 });
    expect(daily.weekday.days).toBe(21);
    expect(daily.firstHalfTotal + daily.secondHalfTotal).toBe(356_000);
  });

  test("共通資産: 増減と、収支との差", () => {
    const assets = buildReviewFacts(material()).assets;
    expect(assets.monthEndTotal).toBe(1_350_000);
    expect(assets.change).toBe(-150_000);
    // 収支は −156,000円、資産は −150,000円
    expect(assets.gapFromBalance).toBe(6_000);
    expect(assets.accounts).toEqual([
      { kind: "main", monthEnd: 300_000, change: -200_000 },
      { kind: "savings", monthEnd: 1_050_000, change: 50_000 },
    ]);
    expect(assets.changeOverYear).toBeNull();
  });

  test("メモは対象月と過去の月（新しい順）を渡す", () => {
    const facts = buildReviewFacts(material());
    expect(facts.memo).toBe("結婚式の前撮り費用を支払った");
    expect(facts.pastMemos).toEqual([{ month: "2026-08", body: "エアコンをよく使った" }]);
  });

  test("過去のカテゴリ別の記録が3か月未満なら、ふだん / ならではを分けない", () => {
    const facts = buildReviewFacts(
      material({
        categoryExpenses: material().categoryExpenses.filter((c) => c.month >= "2026-10"),
      }),
    );
    expect(facts.spending).toBeNull();
    expect(facts.categories.every((c) => c.kind === "unknown")).toBe(true);
  });

  test("未入力は 0円として扱わない", () => {
    const facts = buildReviewFacts(
      material({ dailyExpenses: [], dailyTotals: [], incomes: [], balances: [] }),
    );
    expect(facts.totals).toMatchObject({ income: null, expense: null, balance: null });
    expect(facts.daily).toBeNull();
    expect(facts.assets.monthEndTotal).toBeNull();
    expect(facts.assets.change).toBeNull();
  });

  test("3か月続けて増えているカテゴリを見つける", () => {
    const base = material();
    const facts = buildReviewFacts({
      ...base,
      categoryExpenses: base.categoryExpenses.map((c) =>
        c.categoryId === "utilities" && c.month === "2026-10" ? { ...c, amount: 11_000 } : c,
      ),
    });
    expect(facts.categories[1]!.streak).toEqual({ direction: "up", months: 3 });
  });
});

describe("canGenerateReview / reviewMissingNotes", () => {
  test("支出の記録が1件も無ければ作れない", () => {
    const facts = buildReviewFacts(
      material({ dailyExpenses: [], dailyTotals: [], categoryExpenses: [] }),
    );
    expect(canGenerateReview(facts)).toBe(false);
  });

  test("そろっている月は、足りないものが無い", () => {
    const facts = buildReviewFacts(material());
    expect(canGenerateReview(facts)).toBe(true);
    expect(reviewMissingNotes(facts)).toEqual([]);
  });

  test("足りない記録を伝える", () => {
    const base = material();
    const notes = reviewMissingNotes(
      buildReviewFacts({
        ...base,
        dailyExpenses: base.dailyExpenses.slice(0, 20),
        dailyTotals: [{ month: "2026-11", total: 40_000, enteredDays: 20 }],
        incomes: [],
        memos: [],
        balances: [],
      }),
    );
    expect(notes).toEqual([
      "日別の支出があと10日分",
      "収入（共通口座への入金）",
      "月末の残高",
      "メモ（できごとを書いておくと、背景をふまえたレビューになります）",
    ]);
  });
});

describe("入金がいつもの月より目立って多いとき", () => {
  test("差額を「臨時の入金を含む可能性」の目安として出す。いつもどおりなら出さない", () => {
    const base = material();
    const usual = buildReviewFacts(base);
    expect(usual.history.incomeAboveTypical).toBeNull();

    const typical = usual.history.typicalIncome!;
    const withBonus = buildReviewFacts({
      ...base,
      incomes: base.incomes.map((i) =>
        i.month === base.month ? { ...i, amount: typical + 300_000 } : i,
      ),
    });
    expect(withBonus.history.incomeAboveTypical).toBe(300_000);
  });
});

describe("hashReviewMaterial", () => {
  test("数字の前提の版を含める。版 0 は前提を導入する前のハッシュ", () => {
    const base = material();
    expect(hashReviewMaterial(base)).toBe(hashReviewMaterial(base, PREMISES_VERSION));
    expect(hashReviewMaterial(base)).not.toBe(hashReviewMaterial(base, 0));
    // 導入前のハッシュは、導入前の実装が出していた値のまま（保存済みのレビューと突き合わせるため）
    expect(hashReviewMaterial(base, 0)).toBe("038056a7423754");
  });

  test("同じ材料なら同じ値（並び順や today に左右されない）", () => {
    const base = material();
    expect(hashReviewMaterial(base)).toBe(
      hashReviewMaterial({
        ...base,
        today: "2027-03-01",
        incomes: base.incomes.toReversed(),
      }),
    );
  });

  test("金額・メモ・残高が変わると値が変わる", () => {
    const base = material();
    const original = hashReviewMaterial(base);
    expect(
      hashReviewMaterial({ ...base, memos: [{ month: "2026-11", body: "書き直した" }] }),
    ).not.toBe(original);
    expect(
      hashReviewMaterial({
        ...base,
        dailyExpenses: base.dailyExpenses.map((d, i) => (i === 3 ? { ...d, amount: 1 } : d)),
      }),
    ).not.toBe(original);
    expect(hashReviewMaterial({ ...base, balances: base.balances.slice(1) })).not.toBe(original);
  });

  test("月が終わると値が変わる（途中のレビューは作り直せる）", () => {
    const base = material();
    expect(hashReviewMaterial({ ...base, today: "2026-11-20" })).not.toBe(hashReviewMaterial(base));
  });
});
