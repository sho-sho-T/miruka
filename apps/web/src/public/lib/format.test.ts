import { describe, expect, test } from "vitest";

import {
  amountToInput,
  formatCompactYen,
  formatDateShort,
  formatPercent,
  formatSignedYen,
  formatYen,
  parseAmountInput,
} from "./format";

describe("金額の表示", () => {
  test("3桁区切り・円", () => {
    expect(formatYen(1234567)).toBe("1,234,567円");
    expect(formatYen(0)).toBe("0円");
  });

  test("収支のプラス・マイナスを符号で区別する", () => {
    expect(formatSignedYen(64000)).toBe("+64,000円");
    expect(formatSignedYen(-12000)).toBe("−12,000円");
    expect(formatSignedYen(0)).toBe("±0円");
  });

  test("コンパクト表記", () => {
    expect(formatCompactYen(5200)).toBe("5,200");
    expect(formatCompactYen(12000)).toBe("1.2万");
    expect(formatCompactYen(1500000)).toBe("150万");
    expect(formatCompactYen(-30000)).toBe("−3万");
  });

  test("割合・日付", () => {
    expect(formatPercent(0.3214)).toBe("32.1%");
    expect(formatDateShort("2026-12-03")).toBe("12/3(木)");
  });
});

describe("parseAmountInput", () => {
  test("空欄は未入力（null）、0 は 0円", () => {
    expect(parseAmountInput("")).toEqual({ ok: true, value: null });
    expect(parseAmountInput("  ")).toEqual({ ok: true, value: null });
    expect(parseAmountInput("0")).toEqual({ ok: true, value: 0 });
  });

  test("カンマ・円・全角数字を許容する", () => {
    expect(parseAmountInput("12,800")).toEqual({ ok: true, value: 12800 });
    expect(parseAmountInput("１２，８００円")).toEqual({ ok: true, value: 12800 });
    expect(parseAmountInput("¥5,200")).toEqual({ ok: true, value: 5200 });
  });

  test("負の数・小数・文字は拒否する", () => {
    expect(parseAmountInput("-100").ok).toBe(false);
    expect(parseAmountInput("100.5").ok).toBe(false);
    expect(parseAmountInput("abc").ok).toBe(false);
    expect(parseAmountInput("9999999999999").ok).toBe(false);
  });

  test("amountToInput", () => {
    expect(amountToInput(null)).toBe("");
    expect(amountToInput(0)).toBe("0");
    expect(amountToInput(12800)).toBe("12,800");
  });
});
