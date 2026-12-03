import type {
  AccountDto,
  BalanceRecordDto,
  CategoryDto,
  DailyExpenseDto,
  IncomeDto,
  MemoDto,
} from "@contracts/household-public";
import type { HouseholdReadRepository, MonthlyDailyTotal } from "@modules/household-read-model";
import {
  accountBalancesTable,
  accountsTable,
  dailyExpensesTable,
  expenseCategoriesTable,
  monthlyCategoryExpensesTable,
  monthlyIncomesTable,
  monthlyMemosTable,
  usersTable,
  type AppDatabase,
} from "@platform/db-d1";
import { and, asc, between, count, desc, eq, sql, sum } from "drizzle-orm";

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
}
