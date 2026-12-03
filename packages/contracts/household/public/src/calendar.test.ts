import { describe, expect, test } from "vitest";

import {
  addMonths,
  currentYearMonth,
  datesOfMonth,
  dayOfWeek,
  daysInMonth,
  expectedDaysInMonth,
  isMonthClosed,
  isValidDate,
  isValidYearMonth,
  lastDayOfMonth,
  monthRange,
  todayInTokyo,
} from "./calendar";

describe("todayInTokyo / currentYearMonth", () => {
  test("UTC 14:59 は東京の同日 23:59", () => {
    expect(todayInTokyo(new Date("2026-12-03T14:59:59Z"))).toBe("2026-12-03");
  });

  test("UTC 15:00 は東京の翌日 0:00", () => {
    expect(todayInTokyo(new Date("2026-12-03T15:00:00Z"))).toBe("2026-12-04");
  });

  test("UTC の大晦日 15:00 は東京では翌年の元日（年をまたぐ）", () => {
    expect(currentYearMonth(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01");
  });
});

describe("daysInMonth", () => {
  test.each([
    ["2026-01", 31],
    ["2026-02", 28],
    ["2028-02", 29],
    ["2100-02", 28],
    ["2000-02", 29],
    ["2026-04", 30],
    ["2026-12", 31],
  ])("%s は %i 日", (ym, days) => {
    expect(daysInMonth(ym)).toBe(days);
  });

  test("うるう年の2月は29日まで列挙される", () => {
    const dates = datesOfMonth("2028-02");
    expect(dates).toHaveLength(29);
    expect(dates.at(-1)).toBe("2028-02-29");
    expect(lastDayOfMonth("2027-02")).toBe("2027-02-28");
  });
});

describe("isValidDate / isValidYearMonth", () => {
  test("存在しない日付は不正", () => {
    expect(isValidDate("2027-02-29")).toBe(false);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-04-31")).toBe(false);
    expect(isValidDate("2026-4-1")).toBe(false);
    expect(isValidDate(20260401)).toBe(false);
  });

  test("年月の形式", () => {
    expect(isValidYearMonth("2026-12")).toBe(true);
    expect(isValidYearMonth("2026-13")).toBe(false);
    expect(isValidYearMonth("2026-00")).toBe(false);
    expect(isValidYearMonth("2026-1")).toBe(false);
  });
});

describe("addMonths / monthRange", () => {
  test("年をまたいで前後に移動できる", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-03", -15)).toBe("2024-12");
    expect(addMonths("2026-03", 24)).toBe("2028-03");
  });

  test("monthRange は終端を含む古い順の連続した月", () => {
    expect(monthRange("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("expectedDaysInMonth / isMonthClosed", () => {
  test("過去の月は全日、今月は今日まで、未来の月は0日", () => {
    expect(expectedDaysInMonth("2026-11", "2026-12-03")).toBe(30);
    expect(expectedDaysInMonth("2026-12", "2026-12-03")).toBe(3);
    expect(expectedDaysInMonth("2027-01", "2026-12-03")).toBe(0);
  });

  test("月が終わっているか", () => {
    expect(isMonthClosed("2026-11", "2026-12-01")).toBe(true);
    expect(isMonthClosed("2026-12", "2026-12-31")).toBe(false);
  });
});

test("dayOfWeek", () => {
  expect(dayOfWeek("2026-12-03")).toBe(4);
  expect(dayOfWeek("2026-12-06")).toBe(0);
});
