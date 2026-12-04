import {
  HouseholdReviewGenerationError,
  HouseholdReviewLimitError,
  HouseholdReviewUnavailableError,
  HouseholdValidationError,
  REVIEW_DAILY_LIMIT,
  REVIEW_LOCK_SECONDS,
  ReviewContentSchema,
  addMonths,
  formatYearMonthJa,
  type GenerateMonthlyReviewCommand,
  type HouseholdError,
  type ReviewContentDto,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  ensureNotFutureMonth,
  findUngroundedFigures,
  type MonthlyReviewRepository,
  type ReviewFactsProvider,
  type ReviewGenerationUsage,
  type ReviewWriter,
  type ReviewWriterFailureReason,
  type ReviewWriterInput,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** AI を呼ぶ回数の上限（1回目 + 書き直し1回）。使えない出力が続いても費用が膨らまないようにする */
const MAX_ATTEMPTS = 2;

export interface ReviewDependencies {
  readonly repository: MonthlyReviewRepository;
  readonly facts: ReviewFactsProvider;
  /** null なら未設定（API キーが無い） */
  readonly writer: ReviewWriter | null;
}

const failureMessages: Record<ReviewWriterFailureReason, string> = {
  "rate-limited":
    "AIサービスが混み合っているか、利用枠の上限に達しています。少し時間をおいてお試しください",
  blocked: "AIサービスがこの内容では文章を作れませんでした。メモの内容を見直してお試しください",
  "invalid-response": "AIからうまく読み取れる返事が届きませんでした。もう一度お試しください",
  unavailable: "AIサービスに接続できませんでした。少し時間をおいてお試しください",
  timeout: "AIサービスからの返事に時間がかかりすぎました。もう一度お試しください",
};

type Draft =
  | { readonly ok: true; readonly content: ReviewContentDto }
  | { readonly ok: false; readonly errorCode: string; readonly feedback: string };

/**
 * その月の AI 家計レビューを作って保存する。
 *
 * 不要な AI 呼び出しを避けるため、呼び出す前に次を確かめる:
 * - 記録が1件も無い月は作らない
 * - 前回から記録もメモも変わっていなければ作り直さない
 * - 1日の回数の上限を超えたら作らない
 * - 同じ月を相手が作成中なら作らない
 *
 * AI の出力は形式と数値（事実に無い金額・割合が含まれないか）を検証し、
 * 通らなければ1回だけ書き直させる。それでも通らなければ保存しない。
 */
export class GenerateMonthlyReviewHandler {
  constructor(
    private readonly deps: ReviewDependencies | null,
    private readonly clock: Clock,
  ) {}

  execute(
    command: GenerateMonthlyReviewCommand,
    context: Context,
  ): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      if (!this.deps?.writer) return err(new HouseholdReviewUnavailableError());
      const { repository, facts: factsProvider, writer } = this.deps;
      const { month } = command;

      const notFuture = ensureNotFutureMonth(month, stamp.value.today);
      if (notFuture.isErr()) return err(notFuture.error);

      const { facts, inputHash } = await factsProvider.build(month);
      if (facts.totals.expense === null && facts.categories.every((c) => c.amount === null)) {
        return err(
          new HouseholdValidationError(
            `${formatYearMonthJa(month)}の支出がまだ記録されていないため、レビューを作れません`,
          ),
        );
      }

      const existing = await repository.findReview(month);
      if (existing?.inputHash === inputHash) {
        return err(
          new HouseholdValidationError(
            "前回のレビューから記録もメモも変わっていないため、作り直しません",
          ),
        );
      }

      const now = this.clock().getTime();
      const usedToday = await repository.countGenerationsSince(
        new Date(now - 86_400_000).toISOString(),
      );
      if (usedToday >= REVIEW_DAILY_LIMIT) {
        return err(
          new HouseholdReviewLimitError(
            `レビューを作れるのは1日${REVIEW_DAILY_LIMIT}回までです。あした、またお試しください`,
          ),
        );
      }

      const generationId = uuidv7();
      const started = await repository.startGeneration({
        id: generationId,
        month,
        startedAt: stamp.value.at,
        startedBy: stamp.value.userId,
        staleBefore: new Date(now - REVIEW_LOCK_SECONDS * 1000).toISOString(),
      });
      if (!started) {
        return err(
          new HouseholdReviewLimitError(
            "いま、この月のレビューを作成中です。少し待ってから画面を読み込み直してください",
          ),
        );
      }

      const previousMonth = addMonths(month, -1);
      const previousReview = await repository.findReview(previousMonth);
      const input: ReviewWriterInput = {
        facts,
        previous: previousReview
          ? {
              month: previousMonth,
              headline: previousReview.content.headline,
              questions: previousReview.content.questions,
            }
          : null,
        feedback: null,
      };

      const usage = { model: null as string | null, inputTokens: 0, outputTokens: 0 };
      const usageRecord = (): ReviewGenerationUsage => ({
        model: usage.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
      });
      const fail = async (errorCode: string, message: string) => {
        await repository.failGeneration(generationId, {
          finishedAt: this.clock().toISOString(),
          errorCode,
          ...usageRecord(),
        });
        return err(new HouseholdReviewGenerationError(message));
      };

      let feedback: string | null = null;
      let lastErrorCode = "invalid-response";
      try {
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
          const result = await writer.write({ ...input, feedback });
          if (result.usage) {
            usage.model = result.usage.model;
            usage.inputTokens += result.usage.inputTokens ?? 0;
            usage.outputTokens += result.usage.outputTokens ?? 0;
          }
          if (!result.ok) return await fail(result.reason, failureMessages[result.reason]);

          const draft = this.check(result.content, facts);
          if (draft.ok) {
            await repository.completeGeneration(
              generationId,
              { month, content: draft.content, facts, inputHash, model: result.usage.model },
              usageRecord(),
              { userId: stamp.value.userId, at: this.clock().toISOString() },
            );
            return ok(undefined);
          }
          feedback = draft.feedback;
          lastErrorCode = draft.errorCode;
        }
      } catch (error) {
        // 作成中の記録を残したままにしない（残ると、しばらく作り直せなくなる）
        await repository.failGeneration(generationId, {
          finishedAt: this.clock().toISOString(),
          errorCode: "unexpected",
          ...usageRecord(),
        });
        throw error;
      }
      return fail(lastErrorCode, failureMessages["invalid-response"]);
    });
  }

  /** AI の出力を検証する。形式が違う、または裏づけの無い数値があれば書き直しの指示を返す */
  private check(raw: unknown, facts: Parameters<typeof findUngroundedFigures>[1]): Draft {
    const parsed = ReviewContentSchema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join(" / ");
      return {
        ok: false,
        errorCode: "invalid-format",
        feedback: `前回の出力は指定した形式に合っていませんでした（${issues}）。形式と文字数を守って書き直してください。`,
      };
    }
    const ungrounded = findUngroundedFigures(parsed.data, facts);
    if (ungrounded.length > 0) {
      return {
        ok: false,
        errorCode: "ungrounded-figures",
        feedback: `前回の出力には、資料に無い数値が含まれていました: ${ungrounded.join("、")}。金額と割合は資料にある値だけを、計算せずにそのまま使って書き直してください。`,
      };
    }
    return { ok: true, content: parsed.data };
  }
}
