import type { ReviewContentDto } from "@contracts/household-public";
import type {
  MonthlyReviewRepository,
  ReviewGenerationStart,
  ReviewGenerationUsage,
  ReviewToSave,
} from "@modules/household-write-model";
import { monthlyReviewsTable, reviewGenerationsTable, type AppDatabase } from "@platform/db-d1";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";

export class D1MonthlyReviewRepository implements MonthlyReviewRepository {
  constructor(private readonly db: AppDatabase) {}

  async findReview(month: string) {
    const t = monthlyReviewsTable;
    const [row] = await this.db
      .select({ inputHash: t.inputHash, content: t.content })
      .from(t)
      .where(eq(t.yearMonth, month))
      .limit(1);
    if (!row) return null;
    // 保存時に検証済みの JSON
    return { inputHash: row.inputHash, content: JSON.parse(row.content) as ReviewContentDto };
  }

  async countGenerationsSince(since: string): Promise<number> {
    const t = reviewGenerationsTable;
    const [row] = await this.db.select({ value: count() }).from(t).where(gte(t.startedAt, since));
    return row?.value ?? 0;
  }

  async startGeneration(start: ReviewGenerationStart): Promise<boolean> {
    const t = reviewGenerationsTable;
    // 1トランザクション（D1 の batch）。同じ月の running は部分一意インデックスで1件だけなので、
    // 誰かが作成中なら INSERT は何もしない
    await this.db.batch([
      this.db
        .update(t)
        .set({ status: "failed", finishedAt: start.startedAt, errorCode: "abandoned" })
        .where(
          and(
            eq(t.yearMonth, start.month),
            eq(t.status, "running"),
            lt(t.startedAt, start.staleBefore),
          ),
        ),
      this.db
        .insert(t)
        .values({
          id: start.id,
          yearMonth: start.month,
          status: "running",
          startedAt: start.startedAt,
          startedBy: start.startedBy,
        })
        .onConflictDoNothing(),
    ]);
    const [row] = await this.db.select({ id: t.id }).from(t).where(eq(t.id, start.id)).limit(1);
    return row !== undefined;
  }

  async completeGeneration(
    id: string,
    review: ReviewToSave,
    usage: ReviewGenerationUsage,
    stamp: { readonly userId: string; readonly at: string },
  ): Promise<void> {
    const r = monthlyReviewsTable;
    const g = reviewGenerationsTable;
    const values = {
      content: JSON.stringify(review.content),
      facts: JSON.stringify(review.facts),
      inputHash: review.inputHash,
      model: review.model,
      updatedAt: stamp.at,
      updatedBy: stamp.userId,
    };
    await this.db.batch([
      this.db
        .insert(r)
        .values({
          yearMonth: review.month,
          ...values,
          version: 1,
          createdAt: stamp.at,
          createdBy: stamp.userId,
        })
        .onConflictDoUpdate({
          target: r.yearMonth,
          set: { ...values, version: sql`${r.version} + 1` },
        }),
      this.db
        .update(g)
        .set({ status: "succeeded", finishedAt: stamp.at, ...usage })
        .where(eq(g.id, id)),
    ]);
  }

  async failGeneration(
    id: string,
    result: { readonly finishedAt: string; readonly errorCode: string } & ReviewGenerationUsage,
  ): Promise<void> {
    const g = reviewGenerationsTable;
    await this.db
      .update(g)
      .set({
        status: "failed",
        finishedAt: result.finishedAt,
        errorCode: result.errorCode,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      })
      .where(eq(g.id, id));
  }
}
