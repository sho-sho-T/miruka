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

// ---------------------------------------------------------------------------
// AI 家計レビュー
// ---------------------------------------------------------------------------

/** 1日に作れるレビューの回数（全月の合計）。AI の利用料が想定外に増えないための上限 */
export const REVIEW_DAILY_LIMIT = 10;
/** 作成中とみなす時間（秒）。これを過ぎた「作成中」は失敗として扱う */
export const REVIEW_LOCK_SECONDS = 600;

export const ReviewTopicSchema = z.enum(["everyday", "special", "trend", "assets", "rhythm"]);
export type ReviewTopic = z.infer<typeof ReviewTopicSchema>;

const reviewText = (max: number) => z.string().trim().min(1).max(max);

/**
 * AI が書くレビューの本文。AI の出力の検証と、保存した内容の読み出しの両方に使う。
 * 文字数の上限は「A4 1枚に収まる・スマートフォンで読み切れる」量にするためのもの。
 */
export const ReviewContentSchema = z.object({
  /** その月をひとことで表す見出し */
  headline: reviewText(80),
  /** 月全体のまとめ（2〜3文） */
  summary: reviewText(400),
  /** 気づいたこと */
  observations: z
    .array(z.object({ topic: ReviewTopicSchema, title: reviewText(60), body: reviewText(400) }))
    .min(1)
    .max(4),
  /** よかったこと・続いていること */
  appreciations: z.array(reviewText(240)).max(2),
  /** ふたりで話してみたいこと */
  questions: z.array(reviewText(200)).min(1).max(3),
  /** 来月に向けたひとこと（書くことが無ければ null） */
  lookingAhead: reviewText(300).nullable(),
});
export type ReviewContentDto = z.infer<typeof ReviewContentSchema>;

/** レビューを書く仕組み。none は未設定、sample は API キーなしのローカル確認用 */
export type ReviewGeneratorKind = "gemini" | "sample" | "none";
