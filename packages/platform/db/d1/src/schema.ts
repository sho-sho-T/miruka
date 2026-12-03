import { sql } from "drizzle-orm";
import {
  check,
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
