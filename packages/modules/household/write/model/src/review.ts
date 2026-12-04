import type { ReviewContentDto, ReviewFactsDto } from "@contracts/household-public";

// ---------------------------------------------------------------------------
// ポート
// ---------------------------------------------------------------------------

/** レビューの材料（事実と、材料のハッシュ）を用意する。実装は read 側の集計を使う */
export interface ReviewFactsProvider {
  build(month: string): Promise<{ readonly facts: ReviewFactsDto; readonly inputHash: string }>;
}

/** 前の月のレビューのうち、続きとして触れてよい部分 */
export interface PreviousReviewDigest {
  readonly month: string;
  readonly headline: string;
  readonly questions: readonly string[];
}

export interface ReviewWriterInput {
  readonly facts: ReviewFactsDto;
  readonly previous: PreviousReviewDigest | null;
  /** 1回目の出力が使えなかったときの書き直しの指示 */
  readonly feedback: string | null;
}

export interface ReviewWriterUsage {
  readonly model: string;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
}

export type ReviewWriterFailureReason =
  | "rate-limited"
  | "blocked"
  | "invalid-response"
  | "unavailable"
  | "timeout";

export type ReviewWriterResult =
  | {
      readonly ok: true;
      /** AI が返した JSON（未検証）。検証は呼び出し側で行う */
      readonly content: unknown;
      readonly usage: ReviewWriterUsage;
    }
  | {
      readonly ok: false;
      readonly reason: ReviewWriterFailureReason;
      readonly usage: ReviewWriterUsage | null;
    };

/** レビューの文章を書く仕組み（Gemini など） */
export interface ReviewWriter {
  write(input: ReviewWriterInput): Promise<ReviewWriterResult>;
}

export interface ReviewGenerationStart {
  readonly id: string;
  readonly month: string;
  readonly startedAt: string;
  readonly startedBy: string;
  /** これより前に始まった「作成中」は、途中で止まったものとして失敗扱いにする */
  readonly staleBefore: string;
}

export interface ReviewToSave {
  readonly month: string;
  readonly content: ReviewContentDto;
  readonly facts: ReviewFactsDto;
  readonly inputHash: string;
  readonly model: string;
}

export interface ReviewGenerationUsage {
  readonly model: string | null;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
}

export interface MonthlyReviewRepository {
  findReview(month: string): Promise<{
    readonly inputHash: string;
    readonly content: ReviewContentDto;
  } | null>;
  /** since 以降に始めた作成の回数（失敗も含む） */
  countGenerationsSince(since: string): Promise<number>;
  /**
   * 作成を始めたことを記録する。同じ月を誰かが作成中なら何もせず false を返す
   * （同じ月の running は DB の一意制約で1件だけ）
   */
  startGeneration(start: ReviewGenerationStart): Promise<boolean>;
  /** レビューを保存し（既にあれば置き換え）、作成の記録を成功にする。1トランザクション */
  completeGeneration(
    id: string,
    review: ReviewToSave,
    usage: ReviewGenerationUsage,
    stamp: { readonly userId: string; readonly at: string },
  ): Promise<void>;
  failGeneration(
    id: string,
    result: { readonly finishedAt: string; readonly errorCode: string } & ReviewGenerationUsage,
  ): Promise<void>;
}

// ---------------------------------------------------------------------------
// 数値の裏づけ
// ---------------------------------------------------------------------------

function collectNumbers(value: unknown, into: Set<number>): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    into.add(Math.abs(value));
  } else if (Array.isArray(value)) {
    for (const item of value) collectNumbers(item, into);
  } else if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) collectNumbers(item, into);
  }
}

interface Figure {
  readonly text: string;
  readonly unit: "yen" | "percent";
  readonly value: number;
  /** この幅未満の差なら同じ数値とみなす（「約12万円」など丸めた表記）。0 なら完全一致 */
  readonly tolerance: number;
}

const FIGURE_PATTERN = /(約|およそ|ほぼ)?\s*(\d[\d,]*(?:\.\d+)?)\s*(万|千)?(\d[\d,]*)?\s*(円|%)/g;

function toNumber(text: string): number {
  return Number(text.replaceAll(",", ""));
}

/** 文章の中の金額（円）と割合（%）を取り出す */
export function extractFigures(text: string): Figure[] {
  const figures: Figure[] = [];
  for (const match of text.normalize("NFKC").matchAll(FIGURE_PATTERN)) {
    const [raw, approx, head, scale, tail, unit] = match;
    const base = toNumber(head!);
    if (unit === "%") {
      figures.push({ text: raw.trim(), unit: "percent", value: base, tolerance: 0 });
      continue;
    }
    if (scale) {
      const factor = scale === "万" ? 10_000 : 1_000;
      if (tail) {
        // 「12万3,456円」
        figures.push({
          text: raw.trim(),
          unit: "yen",
          value: base * factor + toNumber(tail),
          tolerance: 0,
        });
      } else {
        // 「12万円」「12.3万円」は丸めた表記
        const decimals = head!.includes(".") ? head!.split(".")[1]!.length : 0;
        figures.push({
          text: raw.trim(),
          unit: "yen",
          value: Math.round(base * factor),
          tolerance: factor / 10 ** decimals,
        });
      }
      continue;
    }
    // 「約85,000円」は、末尾の 0 の桁までを丸めたものとみなす（最大で万の位）
    let tolerance = 0;
    if (approx && base > 0) {
      tolerance = 10;
      while (tolerance < 10_000 && base % (tolerance * 10) === 0) tolerance *= 10;
      if (base % tolerance !== 0) tolerance = 0;
    }
    figures.push({ text: raw.trim(), unit: "yen", value: base, tolerance });
  }
  return figures;
}

function reviewTexts(content: ReviewContentDto): string[] {
  return [
    content.headline,
    content.summary,
    ...content.observations.flatMap((o) => [o.title, o.body]),
    ...content.appreciations,
    ...content.questions,
    ...(content.lookingAhead ? [content.lookingAhead] : []),
  ];
}

/**
 * レビューの文章に出てくる金額・割合のうち、事実（facts）にもメモにも無いもの。
 *
 * AI は計算や数値の引用を間違えることがある。家計のレビューで誤った数値を見せないため、
 * 文章中の金額と割合は「計算済みの事実にある値」か「利用者がメモに書いた値」だけを認める。
 */
export function findUngroundedFigures(content: ReviewContentDto, facts: ReviewFactsDto): string[] {
  const allowed = new Set<number>([0]);
  collectNumbers(facts, allowed);
  const memoTexts = [facts.memo ?? "", ...facts.pastMemos.map((m) => m.body)];
  for (const figure of memoTexts.flatMap(extractFigures)) allowed.add(figure.value);

  const isGrounded = (figure: Figure) => {
    if (allowed.has(figure.value)) return true;
    if (figure.tolerance === 0) return false;
    for (const value of allowed) {
      if (Math.abs(value - figure.value) < figure.tolerance) return true;
    }
    return false;
  };
  const ungrounded = reviewTexts(content)
    .flatMap(extractFigures)
    .filter((figure) => !isGrounded(figure))
    .map((figure) => figure.text);
  return [...new Set(ungrounded)];
}
