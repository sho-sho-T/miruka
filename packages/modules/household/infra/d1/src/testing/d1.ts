import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { D1Database } from "@cloudflare/workers-types";
import { createD1Database, type AppDatabase } from "@platform/db-d1";
import { Miniflare } from "miniflare";

const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../../../platform/db/d1/src/migrations",
);

export interface TestDatabase {
  readonly db: AppDatabase;
  readonly d1: D1Database;
  dispose(): Promise<void>;
}

/** Miniflare のメモリ上の D1 に、本番と同じマイグレーションを適用する */
export async function createTestDatabase(): Promise<TestDatabase> {
  const mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('ok'); } }",
    d1Databases: { DB: "test-db" },
  });
  const d1 = (await mf.getD1Database("DB")) as unknown as D1Database;
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .toSorted();
  for (const file of files) {
    const statements = readFileSync(path.join(migrationsDir, file), "utf8")
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await d1.prepare(statement).run();
    }
  }
  await d1
    .prepare(
      `INSERT INTO users_app (id, sub, email, name, version, created_at, updated_at) VALUES
       ('u-taro', 'sub-taro', 'taro@example.com', 'たろう', 1, '2026-01-01', '2026-01-01'),
       ('u-hanako', 'sub-hanako', 'hanako@example.com', 'はなこ', 1, '2026-01-01', '2026-01-01')`,
    )
    .run();
  return { db: createD1Database(d1), d1, dispose: () => mf.dispose() };
}

/** 家計データだけを消す（口座・初期カテゴリは残す） */
export async function clearHouseholdData(d1: D1Database): Promise<void> {
  for (const table of [
    "daily_expenses",
    "monthly_category_expenses",
    "monthly_incomes",
    "account_balances",
    "monthly_memos",
    "monthly_reviews",
    "review_generations",
  ]) {
    await d1.prepare(`DELETE FROM ${table}`).run();
  }
  await d1.prepare("DELETE FROM expense_categories WHERE created_by <> 'system'").run();
  await d1.prepare("UPDATE expense_categories SET is_active = 1, version = 1").run();
}
