import { dayOfWeek, MAX_AMOUNT } from "@contracts/household-public";

const yenFormatter = new Intl.NumberFormat("ja-JP");

export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** 123456 → "123,456円" */
export function formatYen(value: number): string {
  return `${yenFormatter.format(value)}円`;
}

/** 符号つき。+64,000円 / −12,000円 / ±0円 */
export function formatSignedYen(value: number): string {
  if (value === 0) return "±0円";
  const sign = value > 0 ? "+" : "−";
  return `${sign}${yenFormatter.format(Math.abs(value))}円`;
}

/** 数値だけ（円を付けない）。表やカレンダー用 */
export function formatNumber(value: number): string {
  return yenFormatter.format(value);
}

/** グラフの軸・狭い場所用。12,000 → "1.2万"、1,500,000 → "150万" */
export function formatCompactYen(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 100_000_000) return `${sign}${trim(abs / 100_000_000)}億`;
  if (abs >= 10_000) return `${sign}${trim(abs / 10_000)}万`;
  return `${sign}${yenFormatter.format(abs)}`;
}

function trim(value: number): string {
  return value >= 100 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);
}

/** 0.3214 → "32.1%" */
export function formatPercent(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

/** "2026-12-03" → "12/3(木)" */
export function formatDateShort(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}(${WEEKDAYS[dayOfWeek(date)]})`;
}

/** "2026-12-03" → "12月3日" */
export function formatMonthDay(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}月${d}日`;
}

/** "2026-12" → "12月" */
export function formatMonthOnly(ym: string): string {
  return `${Number(ym.slice(5, 7))}月`;
}

/** "2026-12" → "2026/12"（グラフの軸用。年が変わる月だけ年を付けるときに使う） */
/** "2025-01" → "1月"（グラフの横軸） */
export function formatMonthAxis(ym: string): string {
  return `${Number(ym.slice(5, 7))}月`;
}

/** "2025-01" → "2025年"（グラフの横軸で月の下に添える年） */
export function formatYearAxis(ym: string): string {
  return `${ym.slice(0, 4)}年`;
}

/** ISO 日時 → "2026/12/3 14:05"（Asia/Tokyo） */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export type ParsedAmount =
  | { readonly ok: true; readonly value: number | null }
  | { readonly ok: false; readonly message: string };

/**
 * 金額の入力を解釈する。空欄は「未入力」（null）。
 * 全角数字・カンマ・「円」「¥」・空白を許容する（家計簿アプリからのコピーを想定）。
 */
export function parseAmountInput(text: string): ParsedAmount {
  const normalized = text
    .normalize("NFKC")
    .replace(/[,\s円¥￥]/g, "")
    .trim();
  if (normalized === "") return { ok: true, value: null };
  if (!/^\d+$/.test(normalized)) {
    return { ok: false, message: "0以上の整数で入力してください" };
  }
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value > MAX_AMOUNT) {
    return { ok: false, message: "金額が大きすぎます" };
  }
  return { ok: true, value };
}

/** 入力欄に表示する文字列（未入力は空欄） */
export function amountToInput(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : formatNumber(value);
}
