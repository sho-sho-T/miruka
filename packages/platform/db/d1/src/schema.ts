import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ---------------------------------------------------------------------------
// Auth.js tables (must match @auth/d1-adapter expectations)
// ---------------------------------------------------------------------------

export const authUsersTable = sqliteTable("users", {
  id: text("id").notNull().primaryKey().default(""),
  name: text("name"),
  email: text("email"),
  emailVerified: text("emailVerified"),
  image: text("image"),
});

export const authAccountsTable = sqliteTable("accounts", {
  id: text("id").notNull().primaryKey(),
  userId: text("userId").notNull(),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
  oauth_token_secret: text("oauth_token_secret"),
  oauth_token: text("oauth_token"),
});

export const authSessionsTable = sqliteTable("sessions", {
  id: text("id").notNull(),
  sessionToken: text("sessionToken").notNull().primaryKey(),
  userId: text("userId").notNull(),
  expires: text("expires").notNull(),
});

export const authVerificationTokensTable = sqliteTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull().primaryKey(),
  expires: text("expires").notNull(),
});

// ---------------------------------------------------------------------------
// App tables
// ---------------------------------------------------------------------------

export const usersTable = sqliteTable(
  "users_app",
  {
    id: text("id").primaryKey(),
    /** Google の providerAccountId。seed などでメールアドレスだけ登録された場合は null で、初回ログイン時に紐づける */
    sub: text("sub").unique(),
    email: text("email").notNull(),
    name: text("name"),
    version: integer("version").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [uniqueIndex("users_app_email_unique").on(t.email)],
);

export type UserRow = typeof usersTable.$inferSelect;
export type NewUserRow = typeof usersTable.$inferInsert;

// ---------------------------------------------------------------------------
// Household (共通家計) tables
//
// - 金額はすべて円の整数。未入力はレコードが無いことで表し、0円とは区別する
// - version は楽観ロック用。画面が読み込んだ version と一致するときだけ更新する
// - *_by は users_app.id
// ---------------------------------------------------------------------------

const audit = {
  version: integer("version").notNull(),
  createdAt: text("created_at").notNull(),
  createdBy: text("created_by").notNull(),
  updatedAt: text("updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
};

export const expenseCategoriesTable = sqliteTable(
  "expense_categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    ...audit,
  },
  (t) => [uniqueIndex("expense_categories_name_unique").on(t.name)],
);

export const dailyExpensesTable = sqliteTable(
  "daily_expenses",
  {
    /** YYYY-MM-DD（Asia/Tokyo の日付） */
    date: text("date").primaryKey(),
    amount: integer("amount").notNull(),
    ...audit,
  },
  (t) => [check("daily_expenses_amount_non_negative", sql`${t.amount} >= 0`)],
);

export const monthlyCategoryExpensesTable = sqliteTable(
  "monthly_category_expenses",
  {
    /** YYYY-MM */
    yearMonth: text("year_month").notNull(),
    categoryId: text("category_id")
      .notNull()
      .references(() => expenseCategoriesTable.id),
    amount: integer("amount").notNull(),
    ...audit,
  },
  (t) => [
    primaryKey({ columns: [t.yearMonth, t.categoryId] }),
    check("monthly_category_expenses_amount_non_negative", sql`${t.amount} >= 0`),
  ],
);

export const monthlyIncomesTable = sqliteTable(
  "monthly_incomes",
  {
    yearMonth: text("year_month").primaryKey(),
    amount: integer("amount").notNull(),
    ...audit,
  },
  (t) => [check("monthly_incomes_amount_non_negative", sql`${t.amount} >= 0`)],
);

/** 共通口座。メイン / 貯蓄用の2件だけをマイグレーションで作成する */
export const accountsTable = sqliteTable(
  "bank_accounts",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["main", "savings"] }).notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull(),
    ...audit,
  },
  (t) => [
    uniqueIndex("bank_accounts_kind_unique").on(t.kind),
    check("bank_accounts_kind_valid", sql`${t.kind} IN ('main', 'savings')`),
  ],
);

export const accountBalancesTable = sqliteTable(
  "account_balances",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => accountsTable.id),
    /** YYYY-MM-DD（残高記録日） */
    recordedOn: text("recorded_on").notNull(),
    amount: integer("amount").notNull(),
    ...audit,
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.recordedOn] }),
    check("account_balances_amount_non_negative", sql`${t.amount} >= 0`),
  ],
);

export const monthlyMemosTable = sqliteTable("monthly_memos", {
  yearMonth: text("year_month").primaryKey(),
  body: text("body").notNull(),
  ...audit,
});

// ---------------------------------------------------------------------------
// AI 家計レビュー
// ---------------------------------------------------------------------------

/** 月ごとの AI 家計レビュー（1か月に1件。作り直すと置き換わる） */
export const monthlyReviewsTable = sqliteTable("monthly_reviews", {
  yearMonth: text("year_month").primaryKey(),
  /** レビューの本文（ReviewContentDto の JSON） */
  content: text("content").notNull(),
  /** 作成時に AI に渡した事実（ReviewFactsDto の JSON） */
  facts: text("facts").notNull(),
  /** 材料（記録・メモ）のハッシュ。作成後に記録が変わったかの判定に使う */
  inputHash: text("input_hash").notNull(),
  model: text("model").notNull(),
  ...audit,
});

/**
 * レビュー作成の履歴。二重作成の防止（同じ月の running は1件だけ）、
 * 1日の回数制限、利用量（トークン数）の確認に使う
 */
export const reviewGenerationsTable = sqliteTable(
  "review_generations",
  {
    id: text("id").primaryKey(),
    yearMonth: text("year_month").notNull(),
    status: text("status", { enum: ["running", "succeeded", "failed"] }).notNull(),
    startedAt: text("started_at").notNull(),
    startedBy: text("started_by").notNull(),
    finishedAt: text("finished_at"),
    model: text("model"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    /** 失敗の理由（利用者のデータは入れない） */
    errorCode: text("error_code"),
  },
  (t) => [
    uniqueIndex("review_generations_running_unique")
      .on(t.yearMonth)
      .where(sql`${t.status} = 'running'`),
    index("review_generations_started_at_idx").on(t.startedAt),
    check(
      "review_generations_status_valid",
      sql`${t.status} IN ('running', 'succeeded', 'failed')`,
    ),
  ],
);
