import { z } from "zod";

import { isValidDate, isValidYearMonth } from "./calendar";

/** 扱う金額の上限（円）。誤入力の桁あふれを防ぐ */
export const MAX_AMOUNT = 999_999_999_999;

export const MEMO_MAX_LENGTH = 10_000;
export const CATEGORY_NAME_MAX_LENGTH = 30;
export const ACCOUNT_NAME_MAX_LENGTH = 40;

export const YearMonthSchema = z.string().refine(isValidYearMonth, "年月の形式が正しくありません");
export const DateSchema = z.string().refine(isValidDate, "日付の形式が正しくありません");

export const AmountSchema = z
  .number()
  .int("金額は整数で入力してください")
  .min(0, "金額は0円以上で入力してください")
  .max(MAX_AMOUNT, "金額が大きすぎます");

/** 楽観ロック用。読み込んだ時点の version（未入力だった場合は null） */
export const ExpectedVersionSchema = z.number().int().positive().nullable();

export const AccountKindSchema = z.enum(["main", "savings"]);
export type AccountKind = z.infer<typeof AccountKindSchema>;

export const TrendMonthsSchema = z.union([
  z.literal(3),
  z.literal(6),
  z.literal(12),
  z.literal(24),
]);
export type TrendMonths = z.infer<typeof TrendMonthsSchema>;
