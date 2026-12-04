import type { ReviewContentDto } from "@contracts/household-public";
import type {
  MonthlyReviewRepository,
  ReviewGenerationStart,
  ReviewGenerationUsage,
  ReviewToSave,
} from "@modules/household-write-model";

interface GenerationRow extends ReviewGenerationUsage {
  id: string;
  month: string;
  status: "running" | "succeeded" | "failed";
  startedAt: string;
  errorCode: string | null;
}

/** テスト用のメモリ上のリポジトリ */
export class InMemoryMonthlyReviewRepository implements MonthlyReviewRepository {
  readonly reviews = new Map<string, ReviewToSave & { generatedBy: string }>();
  readonly generations: GenerationRow[] = [];

  async findReview(month: string) {
    const review = this.reviews.get(month);
    return review
      ? { inputHash: review.inputHash, content: review.content as ReviewContentDto }
      : null;
  }

  async countGenerationsSince(since: string) {
    return this.generations.filter((g) => g.startedAt >= since).length;
  }

  async startGeneration(start: ReviewGenerationStart) {
    for (const g of this.generations) {
      if (g.month === start.month && g.status === "running" && g.startedAt < start.staleBefore) {
        g.status = "failed";
        g.errorCode = "abandoned";
      }
    }
    if (this.generations.some((g) => g.month === start.month && g.status === "running")) {
      return false;
    }
    this.generations.push({
      id: start.id,
      month: start.month,
      status: "running",
      startedAt: start.startedAt,
      errorCode: null,
      model: null,
      inputTokens: null,
      outputTokens: null,
    });
    return true;
  }

  async completeGeneration(
    id: string,
    review: ReviewToSave,
    usage: ReviewGenerationUsage,
    stamp: { userId: string; at: string },
  ) {
    this.reviews.set(review.month, { ...review, generatedBy: stamp.userId });
    Object.assign(this.generations.find((g) => g.id === id)!, usage, { status: "succeeded" });
  }

  async failGeneration(
    id: string,
    result: { finishedAt: string; errorCode: string } & ReviewGenerationUsage,
  ) {
    Object.assign(this.generations.find((g) => g.id === id)!, {
      status: "failed",
      errorCode: result.errorCode,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });
  }
}
