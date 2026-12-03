import { datesOfMonth, type MonthDetailDto } from "@contracts/household-public";

/** Excel が UTF-8 と判定できるように先頭に付ける BOM */
const BOM = "﻿";

export type CsvKind = "daily-expenses" | "category-expenses";

export const CSV_KINDS: readonly CsvKind[] = ["daily-expenses", "category-expenses"];

/**
 * CSV の1セル。
 * - 数値はそのまま出力する（Excel で数値として扱える）
 * - 文字列が = + - @ タブ 改行 で始まる場合は先頭に ' を付け、数式として実行されないようにする（CSV インジェクション対策）
 * - カンマ・ダブルクォート・改行を含む場合はダブルクォートで囲む
 */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function toCsv(rows: readonly (readonly (string | number | null)[])[]): string {
  return BOM + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * 日別支出 CSV。対象月の今日までの全日を出力し、未入力の日は金額を空欄、0円の日は 0 とする。
 */
export function buildDailyExpensesCsv(detail: MonthDetailDto): string {
  const amounts = new Map(detail.dailyExpenses.map((d) => [d.date, d.amount]));
  const rows = datesOfMonth(detail.month)
    .filter((date) => date <= detail.today)
    .map((date) => [date, amounts.get(date) ?? null]);
  return toCsv([["日付", "支出合計金額"], ...rows]);
}

/**
 * 月別カテゴリ支出 CSV。表示対象のカテゴリを表示順に出力し、未入力のカテゴリは金額を空欄とする。
 */
export function buildCategoryExpensesCsv(detail: MonthDetailDto): string {
  const rows = detail.breakdown
    .filter((item) => item.amount !== null || item.isActive)
    .map((item) => [detail.month, item.name, item.amount]);
  return toCsv([["対象年月", "カテゴリ", "支出合計金額"], ...rows]);
}

export function csvFileName(kind: CsvKind, month: string): string {
  return `miruka_${kind}_${month}.csv`;
}
