import { currentYearMonth } from "@contracts/household-public";
import { describe, expect, it } from "vitest";

import { resolveMonth, validateMonthSearch, validateRangeSearch } from "./month";

describe("validateMonthSearch", () => {
  it("過去と今月はそのまま使う", () => {
    expect(validateMonthSearch({ month: "2024-02" })).toEqual({ month: "2024-02" });
    expect(validateMonthSearch({ month: currentYearMonth() })).toEqual({
      month: currentYearMonth(),
    });
  });

  it("未来の月・不正な値は、元の値を消して今月扱いにする", () => {
    for (const month of ["2999-01", "2024-13", "2024-2", "abc", 202402, undefined]) {
      const result = validateMonthSearch({ month });
      // キーを残しておかないと、ルーターが元の（不正な）値を使ってしまう
      expect(Object.hasOwn(result, "month")).toBe(true);
      expect(resolveMonth(result)).toBe(currentYearMonth());
    }
  });
});

describe("validateRangeSearch", () => {
  it("3/6/12/24 のみ受け付ける", () => {
    expect(validateRangeSearch({ range: "6" })).toEqual({ range: 6 });
    expect(validateRangeSearch({ range: 5 })).toEqual({ range: undefined });
    expect(Object.hasOwn(validateRangeSearch({}), "range")).toBe(true);
  });
});
