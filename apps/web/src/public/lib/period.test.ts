import { describe, expect, test } from "vitest";

import { resolvePeriod, validatePeriodSearch } from "./period";

const context = { current: "2026-12", firstRecordedMonth: "2024-04" };

describe("validatePeriodSearch", () => {
  test("知らない期間・未来の月・指定以外の from/to は消す", () => {
    expect(validatePeriodSearch({ range: "99" }, "2026-12")).toEqual({
      range: undefined,
      from: undefined,
      to: undefined,
    });
    expect(validatePeriodSearch({ range: "6m", from: "2026-01" }, "2026-12")).toMatchObject({
      range: "6m",
      from: undefined,
    });
    expect(
      validatePeriodSearch({ range: "custom", from: "2026-01", to: "2027-01" }, "2026-12"),
    ).toEqual({ range: "custom", from: "2026-01", to: undefined });
  });

  test("既定（12か月）は URL に残さない", () => {
    expect(validatePeriodSearch({ range: "12m" }, "2026-12").range).toBeUndefined();
  });
});

describe("resolvePeriod", () => {
  test("直近の期間は今月で終わる", () => {
    expect(resolvePeriod({}, context)).toEqual({ from: "2026-01", to: "2026-12" });
    expect(resolvePeriod({ range: "3m" }, context)).toEqual({ from: "2026-10", to: "2026-12" });
    expect(resolvePeriod({ range: "6m" }, { ...context, current: "2026-02" })).toEqual({
      from: "2025-09",
      to: "2026-02",
    });
  });

  test("今年は1月から、全期間はいちばん古い記録の月から", () => {
    expect(resolvePeriod({ range: "year" }, context)).toEqual({ from: "2026-01", to: "2026-12" });
    expect(resolvePeriod({ range: "all" }, context)).toEqual({ from: "2024-04", to: "2026-12" });
    expect(resolvePeriod({ range: "all" }, { ...context, firstRecordedMonth: null })).toEqual({
      from: "2026-12",
      to: "2026-12",
    });
  });

  test("指定は開始と終了を入れ替えてでも正しい順にし、片方が無ければ補う", () => {
    expect(resolvePeriod({ range: "custom", from: "2026-06", to: "2026-03" }, context)).toEqual({
      from: "2026-03",
      to: "2026-06",
    });
    expect(resolvePeriod({ range: "custom", to: "2025-12" }, context)).toEqual({
      from: "2025-01",
      to: "2025-12",
    });
  });

  test("長すぎる期間は120か月に縮める", () => {
    expect(
      resolvePeriod({ range: "all" }, { current: "2026-12", firstRecordedMonth: "2010-01" }),
    ).toEqual({ from: "2017-01", to: "2026-12" });
  });
});
