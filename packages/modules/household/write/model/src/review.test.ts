import type { ReviewContentDto, ReviewFactsDto } from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import { extractFigures, findUngroundedFigures } from "./review";

const facts = {
  totals: { month: "2026-11", income: 200_000, expense: 356_480, balance: -156_480 },
  categories: [{ name: "食費", amount: 44_000, sharePercent: 12 }],
  memo: "ダイニングテーブルを 89,800円で買った",
  pastMemos: [],
} as unknown as ReviewFactsDto;

function content(text: string): ReviewContentDto {
  return {
    headline: "見出し",
    summary: text,
    observations: [{ topic: "everyday", title: "題", body: "本文" }],
    appreciations: [],
    questions: ["問い"],
    lookingAhead: null,
  };
}

describe("extractFigures", () => {
  test("金額と割合を取り出す（全角・カンマ・万）", () => {
    expect(extractFigures("支出は３５６，４８０円、食費は12%、約36万円、12万3,456円")).toEqual([
      { text: "356,480円", unit: "yen", value: 356_480, tolerance: 0 },
      { text: "12%", unit: "percent", value: 12, tolerance: 0 },
      { text: "約36万円", unit: "yen", value: 360_000, tolerance: 10_000 },
      { text: "12万3,456円", unit: "yen", value: 123_456, tolerance: 0 },
    ]);
  });

  test("日付や月数は対象にしない", () => {
    expect(extractFigures("11月14日に、3か月続けて")).toEqual([]);
  });
});

describe("findUngroundedFigures", () => {
  test("事実にある金額・割合は通す（マイナスは絶対値で比べる）", () => {
    expect(
      findUngroundedFigures(
        content("支出は356,480円、収支は156,480円のマイナス。食費は44,000円で12%でした。"),
        facts,
      ),
    ).toEqual([]);
  });

  test("丸めた表記は、近い値が事実にあれば通す", () => {
    expect(
      findUngroundedFigures(content("支出は約36万円、35.6万円、約356,000円、約20万円"), facts),
    ).toEqual([]);
  });

  test("メモに書かれた金額は通す", () => {
    expect(findUngroundedFigures(content("89,800円のテーブル"), facts)).toEqual([]);
  });

  test("事実に無い金額・割合を見つける", () => {
    expect(
      findUngroundedFigures(
        content("支出は356,000円、食費は45,000円で15%、合わせて約50万円でした。"),
        facts,
      ),
    ).toEqual(["356,000円", "45,000円", "15%", "約50万円"]);
  });

  test("見出し・気づき・問いかけなど、すべての文章を調べる", () => {
    const draft: ReviewContentDto = {
      headline: "1円",
      summary: "まとめ",
      observations: [{ topic: "assets", title: "2円", body: "3円" }],
      appreciations: ["4円"],
      questions: ["5円"],
      lookingAhead: "6円",
    };
    expect(findUngroundedFigures(draft, facts)).toEqual(["1円", "2円", "3円", "4円", "5円", "6円"]);
  });
});
