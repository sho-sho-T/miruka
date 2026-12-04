import type { D1Database } from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";

import * as schema from "./schema";

export {
  accountBalancesTable,
  accountsTable,
  authAccountsTable,
  dailyExpensesTable,
  expenseCategoriesTable,
  monthlyCategoryExpensesTable,
  monthlyIncomesTable,
  monthlyMemosTable,
  monthlyReviewsTable,
  reviewGenerationsTable,
  usersTable,
} from "./schema";
export type { NewUserRow, UserRow } from "./schema";

export function createD1Database(binding: D1Database) {
  return drizzle(binding, { schema });
}

export type AppDatabase = ReturnType<typeof createD1Database>;
