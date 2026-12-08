import type {
  AccountDto,
  BalanceRecordDto,
  CategoryDto,
  DailyExpenseDto,
  IncomeDto,
  MemoDto,
  MonthlyReviewIndexItemDto,
  ReviewContentDto,
  ReviewFactsDto,
} from "@contracts/household-public";
import type {
  HouseholdReadRepository,
  MonthlyDailyTotal,
  StoredReview,
} from "@modules/household-read-model";
import {
  accountBalancesTable,
  accountsTable,
  dailyExpensesTable,
  expenseCategoriesTable,
  monthlyCategoryExpensesTable,
  monthlyIncomesTable,
  monthlyMemosTable,
  monthlyReviewsTable,
  reviewGenerationsTable,
  usersTable,
  type AppDatabase,
} from "@platform/db-d1";
import { and, asc, between, count, desc, eq, gte, min, sql, sum } from "drizzle-orm";

export class D1HouseholdReadRepository implements HouseholdReadRepository {
  constructor(private readonly db: AppDatabase) {}

  async listCategories(): Promise<CategoryDto[]> {
    const t = expenseCategoriesTable;
    return this.db
      .select({
        id: t.id,
        name: t.name,
        sortOrder: t.sortOrder,
        isActive: t.isActive,
        version: t.version,
      })
      .from(t)
      .orderBy(asc(t.sortOrder));
  }

  async listAccounts(): Promise<AccountDto[]> {
    const t = accountsTable;
    return this.db
      .select({ id: t.id, kind: t.kind, name: t.name, sortOrder: t.sortOrder, version: t.version })
      .from(t)
      .orderBy(asc(t.sortOrder));
  }

  async listDailyExpenses(fromDate: string, toDate: string): Promise<DailyExpenseDto[]> {
    const t = dailyExpensesTable;
    return this.db
      .select({
        date: t.date,
        amount: t.amount,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(between(t.date, fromDate, toDate))
      .orderBy(asc(t.date));
  }

  async sumDailyExpensesByMonth(fromMonth: string, toMonth: string): Promise<MonthlyDailyTotal[]> {
    const t = dailyExpensesTable;
    const month = sql<string>`substr(${t.date}, 1, 7)`;
    const rows = await this.db
      .select({ month, total: sum(t.amount), enteredDays: count() })
      .from(t)
      .where(between(t.date, `${fromMonth}-01`, `${toMonth}-31`))
      .groupBy(month)
      .orderBy(month);
    return rows.map((r) => ({
      month: r.month,
      total: Number(r.total ?? 0),
      enteredDays: r.enteredDays,
    }));
  }

  async listCategoryExpenses(fromMonth: string, toMonth: string) {
    const t = monthlyCategoryExpensesTable;
    return this.db
      .select({
        month: t.yearMonth,
        categoryId: t.categoryId,
        amount: t.amount,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(between(t.yearMonth, fromMonth, toMonth))
      .orderBy(asc(t.yearMonth));
  }

  async listIncomes(fromMonth: string, toMonth: string): Promise<IncomeDto[]> {
    const t = monthlyIncomesTable;
    return this.db
      .select({
        month: t.yearMonth,
        amount: t.amount,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(between(t.yearMonth, fromMonth, toMonth))
      .orderBy(asc(t.yearMonth));
  }

  async findMemo(month: string): Promise<MemoDto | null> {
    const t = monthlyMemosTable;
    const [row] = await this.db
      .select({
        month: t.yearMonth,
        body: t.body,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(eq(t.yearMonth, month))
      .limit(1);
    return row ?? null;
  }

  async listMemos(fromMonth: string, toMonth: string): Promise<MemoDto[]> {
    const t = monthlyMemosTable;
    return this.db
      .select({
        month: t.yearMonth,
        body: t.body,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(between(t.yearMonth, fromMonth, toMonth))
      .orderBy(asc(t.yearMonth));
  }

  async findReview(month: string): Promise<StoredReview | null> {
    const t = monthlyReviewsTable;
    const [row] = await this.db
      .select({
        month: t.yearMonth,
        content: t.content,
        facts: t.facts,
        inputHash: t.inputHash,
        model: t.model,
        generatedAt: t.updatedAt,
        generatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .where(eq(t.yearMonth, month))
      .limit(1);
    if (!row) return null;
    return {
      ...row,
      // 保存時に検証済みの JSON
      content: JSON.parse(row.content) as ReviewContentDto,
      facts: JSON.parse(row.facts) as ReviewFactsDto,
    };
  }

  async listReviews(): Promise<MonthlyReviewIndexItemDto[]> {
    const t = monthlyReviewsTable;
    return this.db
      .select({
        month: t.yearMonth,
        headline: sql<string>`json_extract(${t.content}, '$.headline')`,
        generatedAt: t.updatedAt,
        expense: sql<number | null>`json_extract(${t.facts}, '$.totals.expense')`,
        everydayTotal: sql<number | null>`json_extract(${t.facts}, '$.spending.everydayTotal')`,
        occasionalTotal: sql<number | null>`json_extract(${t.facts}, '$.spending.occasionalTotal')`,
      })
      .from(t)
      .orderBy(desc(t.yearMonth));
  }

  async hasRunningReviewGeneration(month: string, startedAfter: string): Promise<boolean> {
    const t = reviewGenerationsTable;
    const [row] = await this.db
      .select({ id: t.id })
      .from(t)
      .where(and(eq(t.yearMonth, month), eq(t.status, "running"), gte(t.startedAt, startedAfter)))
      .limit(1);
    return row !== undefined;
  }

  async countReviewGenerationsSince(since: string): Promise<number> {
    const t = reviewGenerationsTable;
    const [row] = await this.db.select({ value: count() }).from(t).where(gte(t.startedAt, since));
    return row?.value ?? 0;
  }

  async listBalances(): Promise<BalanceRecordDto[]> {
    const t = accountBalancesTable;
    return this.db
      .select({
        accountId: t.accountId,
        date: t.recordedOn,
        amount: t.amount,
        version: t.version,
        updatedAt: t.updatedAt,
        updatedByName: usersTable.name,
      })
      .from(t)
      .leftJoin(usersTable, eq(usersTable.id, t.updatedBy))
      .innerJoin(accountsTable, and(eq(accountsTable.id, t.accountId)))
      .orderBy(desc(t.recordedOn), asc(accountsTable.sortOrder));
  }

  async findFirstRecordedMonth(): Promise<string | null> {
    const db = this.db;
    const [daily, category, income, balance, memo] = await Promise.all([
      db.select({ value: min(dailyExpensesTable.date) }).from(dailyExpensesTable),
      db
        .select({ value: min(monthlyCategoryExpensesTable.yearMonth) })
        .from(monthlyCategoryExpensesTable),
      db.select({ value: min(monthlyIncomesTable.yearMonth) }).from(monthlyIncomesTable),
      db.select({ value: min(accountBalancesTable.recordedOn) }).from(accountBalancesTable),
      db.select({ value: min(monthlyMemosTable.yearMonth) }).from(monthlyMemosTable),
    ]);
    const months = [daily, category, income, balance, memo]
      .map((rows) => rows[0]?.value)
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.slice(0, 7));
    return months.length > 0 ? months.toSorted()[0]! : null;
  }
}
