import type { MonthDetailDto } from "@contracts/household-public";
import { describe, expect, test } from "vitest";

import { buildCategoryExpensesCsv, buildDailyExpensesCsv, csvCell, csvFileName } from "./csv";

const BOM = "﻿";

function detail(overrides: Partial<MonthDetailDto>): MonthDetailDto {
  return {
    month: "2026-12",
    today: "2026-12-03",
    categories: [],
    dailyExpenses: [],
    categoryExpenses: [],
    income: null,
    memo: null,
    summary: {} as MonthDetailDto["summary"],
    previousSummary: {} as MonthDetailDto["previousSummary"],
    breakdown: [],
    ...overrides,
  };
}

const audit = { version: 1, updatedAt: "", updatedByName: null };

describe("buildDailyExpensesCsv", () => {
  test("UTF-8 BOM 付きで、今日までの全日を出力し、未入力は空欄・0円は 0", () => {
    const csv = buildDailyExpensesCsv(
      detail({
        dailyExpenses: [
          { date: "2026-12-01", amount: 5200, ...audit },
          { date: "2026-12-02", amount: 0, ...audit },
        ],
      }),
    );
    expect(csv).toBe(
      `${BOM}日付,支出合計金額\r\n2026-12-01,5200\r\n2026-12-02,0\r\n2026-12-03,\r\n`,
    );
  });

  test("過去の月は末日まで出力する（うるう年の2月は29日まで）", () => {
    const csv = buildDailyExpensesCsv(detail({ month: "2028-02", today: "2028-03-10" }));
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(30);
    expect(lines.at(-1)).toBe("2028-02-29,");
  });
});

describe("buildCategoryExpensesCsv", () => {
  test("カテゴリ別の金額を表示順に出力する", () => {
    const csv = buildCategoryExpensesCsv(
      detail({
        breakdown: [
          {
            categoryId: "h",
            name: "住居費",
            isActive: true,
            amount: 80000,
            previousAmount: null,
            share: 0.4,
          },
          {
            categoryId: "f",
            name: "食費",
            isActive: true,
            amount: null,
            previousAmount: 1,
            share: null,
          },
          {
            categoryId: "w",
            name: "結婚式関連",
            isActive: false,
            amount: 120000,
            previousAmount: null,
            share: 0.6,
          },
          {
            categoryId: "o",
            name: "旧",
            isActive: false,
            amount: null,
            previousAmount: 5,
            share: null,
          },
        ],
      }),
    );
    expect(csv).toBe(
      `${BOM}対象年月,カテゴリ,支出合計金額\r\n2026-12,住居費,80000\r\n2026-12,食費,\r\n2026-12,結婚式関連,120000\r\n`,
    );
  });

  test("数式として解釈される名前は無害化する", () => {
    const csv = buildCategoryExpensesCsv(
      detail({
        breakdown: [
          {
            categoryId: "x",
            name: '=HYPERLINK("http://evil")',
            isActive: true,
            amount: 1,
            previousAmount: null,
            share: 1,
          },
        ],
      }),
    );
    expect(csv).toContain(`2026-12,"'=HYPERLINK(""http://evil"")",1`);
  });
});

describe("csvCell", () => {
  test.each([
    ["+1", "'+1"],
    ["-1", "'-1"],
    ["@SUM(A1)", "'@SUM(A1)"],
    ["a,b", '"a,b"'],
    ["日用品", "日用品"],
  ])("%s → %s", (input, expected) => {
    expect(csvCell(input)).toBe(expected);
  });

  test("数値・null", () => {
    expect(csvCell(0)).toBe("0");
    expect(csvCell(null)).toBe("");
  });
});

test("ファイル名に対象年月と種別を含める", () => {
  expect(csvFileName("daily-expenses", "2026-12")).toBe("miruka_daily-expenses_2026-12.csv");
});
