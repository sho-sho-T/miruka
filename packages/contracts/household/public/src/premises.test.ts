import { describe, expect, test } from "vitest";

import {
  ANALYSIS_GUIDELINES,
  HOUSEHOLD_PREMISES,
  renderAnalysisGuidelines,
  renderPremises,
} from "./premises";

describe("数字の前提", () => {
  test("誤解しやすい点（範囲・基準・口座間の移動・差額・未入力）をすべて含む", () => {
    expect(HOUSEHOLD_PREMISES.map((p) => p.key)).toEqual([
      "scope",
      "income",
      "expense",
      "difference",
      "assets",
      "timing",
      "transfer",
      "gap",
      "missing",
    ]);
    const text = renderPremises();
    expect(text).toContain("個人の現金で払った共通の支出");
    expect(text).toContain("購入した日で記録");
    expect(text).toContain("まだ引き落とされていない分は差し引いていない");
    expect(text).toContain("差がマイナスでも赤字とは限らず");
    expect(text).toContain("原因を確かめられているわけでもない");
  });

  test("1行に1つの前提として書き出す", () => {
    expect(renderPremises().split("\n")).toHaveLength(HOUSEHOLD_PREMISES.length);
    expect(renderAnalysisGuidelines().split("\n")).toHaveLength(ANALYSIS_GUIDELINES.length);
    expect(renderAnalysisGuidelines()).toContain("事実・そこからの推定・分からないことを区別");
  });
});
