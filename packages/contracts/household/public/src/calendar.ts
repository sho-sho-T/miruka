/**
 * 日付・年月のユーティリティ。日付は "YYYY-MM-DD"、年月は "YYYY-MM" の文字列で扱う。
 * 「今日」「今月」はすべて Asia/Tokyo（UTC+9、夏時間なし）で判定する。
 */

const TOKYO_OFFSET_MS = 9 * 60 * 60 * 1000;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

export function isValidYearMonth(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = YEAR_MONTH_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= 2000 && year <= 2999 && month >= 1 && month <= 12;
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const ym = `${match[1]}-${match[2]}`;
  if (!isValidYearMonth(ym)) return false;
  const day = Number(match[3]);
  return day >= 1 && day <= daysInMonth(ym);
}

function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split("-");
  return { year: Number(y), month: Number(m) };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatYearMonth(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

/** Asia/Tokyo における今日の日付 */
export function todayInTokyo(now: Date = new Date()): string {
  return new Date(now.getTime() + TOKYO_OFFSET_MS).toISOString().slice(0, 10);
}

/** Asia/Tokyo における今月 */
export function currentYearMonth(now: Date = new Date()): string {
  return todayInTokyo(now).slice(0, 7);
}

export function yearMonthOf(date: string): string {
  return date.slice(0, 7);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(ym: string): number {
  const { year, month } = parseYearMonth(ym);
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function firstDayOfMonth(ym: string): string {
  return `${ym}-01`;
}

export function lastDayOfMonth(ym: string): string {
  return `${ym}-${pad2(daysInMonth(ym))}`;
}

/** その月のすべての日付（1日から末日まで） */
export function datesOfMonth(ym: string): string[] {
  const days = daysInMonth(ym);
  return Array.from({ length: days }, (_, i) => `${ym}-${pad2(i + 1)}`);
}

export function addMonths(ym: string, delta: number): string {
  const { year, month } = parseYearMonth(ym);
  const index = year * 12 + (month - 1) + delta;
  return formatYearMonth(Math.floor(index / 12), (index % 12) + 1);
}

/** endYm を最後とする連続した count か月（古い順） */
export function monthRange(endYm: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(endYm, i - (count - 1)));
}

/** 曜日（0 = 日曜） */
export function dayOfWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
}

/**
 * その月のうち、入力が期待される日数（今日までの日数）。
 * 過去の月は全日、今月は今日まで、未来の月は 0。
 */
export function expectedDaysInMonth(ym: string, today: string): number {
  const current = yearMonthOf(today);
  if (ym < current) return daysInMonth(ym);
  if (ym > current) return 0;
  return Number(today.slice(8, 10));
}

/** その月が終わっているか（今日がその月より後か） */
export function isMonthClosed(ym: string, today: string): boolean {
  return ym < yearMonthOf(today);
}

/** "2026-12-03" → "2026年12月3日" */
export function formatDateJa(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

/** "2026-12" → "2026年12月" */
export function formatYearMonthJa(ym: string): string {
  const { year, month } = parseYearMonth(ym);
  return `${year}年${month}月`;
}
