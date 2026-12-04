import { logger } from "@lib/public-logger";
import type {
  ReviewWriter,
  ReviewWriterFailureReason,
  ReviewWriterInput,
  ReviewWriterResult,
  ReviewWriterUsage,
} from "@modules/household-write-model";

import { buildUserPrompt, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION } from "./prompt";

export const DEFAULT_GEMINI_MODEL = "gemini-4-carbon";
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
/**
 * 1回の呼び出しを待つ上限。思考するモデル（gemini-4-carbon など）は応答に数分かかることがある。
 * 多くて2回呼ぶので、2回分が REVIEW_LOCK_SECONDS に収まる長さにしておく。
 */
const DEFAULT_TIMEOUT_MS = 240_000;
/** 文章を書くだけなので、思考は浅くして待ち時間と費用を抑える */
const THINKING = { thinkingConfig: { thinkingLevel: "low" } };

export interface GeminiReviewWriterOptions {
  readonly apiKey: string;
  readonly model?: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetch?: typeof fetch;
}

/**
 * 出力を JSON にそろえる指定のしかた。Gemini API は世代によって指定のフィールドが違うため、
 * 新しい形から順に試し、400（知らないフィールド）なら次の形に切り替える。
 * どの形でも、返ってきた内容は呼び出し側（GenerateMonthlyReviewHandler）が検証する。
 */
const OUTPUT_CONFIGS: readonly (Record<string, unknown> | null)[] = [
  {
    ...THINKING,
    responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: RESPONSE_SCHEMA } },
  },
  { ...THINKING, responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA },
  // 思考の深さの指定を受け付けないモデル向け
  { responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA },
  // 指定なし（プロンプトの指示だけで JSON を書かせる）
  null,
];

interface GeminiResponse {
  readonly candidates?: readonly {
    readonly content?: {
      readonly parts?: readonly { readonly text?: string; readonly thought?: boolean }[];
    };
    readonly finishReason?: string;
  }[];
  readonly promptFeedback?: { readonly blockReason?: string };
  readonly usageMetadata?: {
    readonly promptTokenCount?: number;
    readonly candidatesTokenCount?: number;
    readonly thoughtsTokenCount?: number;
  };
}

const BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
]);

/** ```json ... ``` で囲まれていても読めるようにする */
export function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  const body = fenced ? fenced[1]! : trimmed;
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

/**
 * Google Gemini API（generateContent）でレビューを書く。
 *
 * - SDK は使わず fetch で呼ぶ（Cloudflare Workers でそのまま動き、依存を増やさない）
 * - API キーはヘッダで送る（URL に載せるとログに残りうる）
 * - 家計の内容やメモはログに出さない（出すのは HTTP ステータスとエラーの種類だけ）
 */
export class GeminiReviewWriter implements ReviewWriter {
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;
  /** 前回うまくいった OUTPUT_CONFIGS の位置 */
  private configIndex = 0;

  constructor(private readonly options: GeminiReviewWriterOptions) {
    this.model = options.model?.trim() || DEFAULT_GEMINI_MODEL;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = options.fetch ?? ((...args) => fetch(...args));
  }

  async write(input: ReviewWriterInput): Promise<ReviewWriterResult> {
    const prompt = buildUserPrompt(input);
    for (let index = this.configIndex; index < OUTPUT_CONFIGS.length; index += 1) {
      const response = await this.request(prompt, OUTPUT_CONFIGS[index]!);
      if (response.kind === "bad-request" && index < OUTPUT_CONFIGS.length - 1) continue;
      if (response.kind === "ok") {
        this.configIndex = index;
        return this.interpret(response.body);
      }
      return this.failure(response.kind === "bad-request" ? "unavailable" : response.kind);
    }
    return this.failure("unavailable");
  }

  private failure(
    reason: ReviewWriterFailureReason,
    usage: ReviewWriterUsage | null = null,
  ): ReviewWriterResult {
    return { ok: false, reason, usage };
  }

  private async request(
    prompt: string,
    outputConfig: Record<string, unknown> | null,
  ): Promise<
    | { kind: "ok"; body: GeminiResponse }
    | { kind: "bad-request" | "rate-limited" | "unavailable" | "timeout" }
  > {
    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
    try {
      const response = await this.fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.options.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          ...(outputConfig ? { generationConfig: outputConfig } : {}),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (response.ok) return { kind: "ok", body: (await response.json()) as GeminiResponse };
      // 本文には送った内容が含まれうるので、ステータスだけを記録する
      logger.warn(`Gemini API responded with HTTP ${response.status} (model: ${this.model})`);
      if (response.status === 400) return { kind: "bad-request" };
      if (response.status === 429) return { kind: "rate-limited" };
      return { kind: "unavailable" };
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") return { kind: "timeout" };
      logger.warn(`Gemini API request failed: ${name || "unknown error"}`);
      return { kind: "unavailable" };
    }
  }

  private interpret(body: GeminiResponse): ReviewWriterResult {
    const meta = body.usageMetadata;
    const usage: ReviewWriterUsage = {
      model: this.model,
      inputTokens: meta?.promptTokenCount ?? null,
      outputTokens:
        meta?.candidatesTokenCount === undefined && meta?.thoughtsTokenCount === undefined
          ? null
          : (meta?.candidatesTokenCount ?? 0) + (meta?.thoughtsTokenCount ?? 0),
    };
    const candidate = body.candidates?.[0];
    if (
      body.promptFeedback?.blockReason ||
      (candidate?.finishReason && BLOCKED_FINISH_REASONS.has(candidate.finishReason))
    ) {
      return this.failure("blocked", usage);
    }
    const text = (candidate?.content?.parts ?? [])
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text)
      .join("");
    const content = parseJsonText(text);
    if (content === undefined) return this.failure("invalid-response", usage);
    return { ok: true, content, usage };
  }
}
