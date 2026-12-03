import {
  parseBalanceKey,
  type AccountRecord,
  type AuditStamp,
  type CategoryRecord,
  type HouseholdWriteRepository,
  type PlannedOperation,
} from "@modules/household-write-model";
import {
  accountBalancesTable,
  accountsTable,
  dailyExpensesTable,
  expenseCategoriesTable,
  monthlyCategoryExpensesTable,
  monthlyIncomesTable,
  monthlyMemosTable,
  type AppDatabase,
} from "@platform/db-d1";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

type Statement = BatchItem<"sqlite">;

function created(stamp: AuditStamp) {
  return {
    createdAt: stamp.at,
    createdBy: stamp.userId,
    updatedAt: stamp.at,
    updatedBy: stamp.userId,
  };
}

function updated(stamp: AuditStamp) {
  return { updatedAt: stamp.at, updatedBy: stamp.userId };
}

export class D1HouseholdWriteRepository implements HouseholdWriteRepository {
  constructor(private readonly db: AppDatabase) {}

  /** すべての文を1トランザクションで実行する（D1 の batch） */
  private async runBatch(statements: Statement[]): Promise<void> {
    if (statements.length === 0) return;
    await this.db.batch(statements as [Statement, ...Statement[]]);
  }

  async findDailyExpenseVersions(dates: readonly string[]) {
    if (dates.length === 0) return new Map<string, number>();
    const rows = await this.db
      .select({ key: dailyExpensesTable.date, version: dailyExpensesTable.version })
      .from(dailyExpensesTable)
      .where(inArray(dailyExpensesTable.date, [...dates]));
    return new Map(rows.map((r) => [r.key, r.version]));
  }

  async applyDailyExpenses(operations: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    const t = dailyExpensesTable;
    await this.runBatch(
      operations.map((op): Statement => {
        switch (op.kind) {
          case "insert":
            return this.db
              .insert(t)
              .values({ date: op.key, amount: op.value, version: op.version, ...created(stamp) });
          case "update":
            return this.db
              .update(t)
              .set({ amount: op.value, version: op.version, ...updated(stamp) })
              .where(and(eq(t.date, op.key), eq(t.version, op.version - 1)));
          case "delete":
            return this.db.delete(t).where(eq(t.date, op.key));
        }
      }),
    );
  }

  async findCategoryExpenseVersions(month: string, categoryIds: readonly string[]) {
    if (categoryIds.length === 0) return new Map<string, number>();
    const t = monthlyCategoryExpensesTable;
    const rows = await this.db
      .select({ key: t.categoryId, version: t.version })
      .from(t)
      .where(and(eq(t.yearMonth, month), inArray(t.categoryId, [...categoryIds])));
    return new Map(rows.map((r) => [r.key, r.version]));
  }

  async applyCategoryExpenses(
    month: string,
    operations: readonly PlannedOperation<number>[],
    stamp: AuditStamp,
  ) {
    const t = monthlyCategoryExpensesTable;
    await this.runBatch(
      operations.map((op): Statement => {
        const key = and(eq(t.yearMonth, month), eq(t.categoryId, op.key));
        switch (op.kind) {
          case "insert":
            return this.db.insert(t).values({
              yearMonth: month,
              categoryId: op.key,
              amount: op.value,
              version: op.version,
              ...created(stamp),
            });
          case "update":
            return this.db
              .update(t)
              .set({ amount: op.value, version: op.version, ...updated(stamp) })
              .where(and(key, eq(t.version, op.version - 1)));
          case "delete":
            return this.db.delete(t).where(key);
        }
      }),
    );
  }

  async findIncomeVersions(months: readonly string[]) {
    if (months.length === 0) return new Map<string, number>();
    const t = monthlyIncomesTable;
    const rows = await this.db
      .select({ key: t.yearMonth, version: t.version })
      .from(t)
      .where(inArray(t.yearMonth, [...months]));
    return new Map(rows.map((r) => [r.key, r.version]));
  }

  async applyIncomes(operations: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    const t = monthlyIncomesTable;
    await this.runBatch(
      operations.map((op): Statement => {
        switch (op.kind) {
          case "insert":
            return this.db.insert(t).values({
              yearMonth: op.key,
              amount: op.value,
              version: op.version,
              ...created(stamp),
            });
          case "update":
            return this.db
              .update(t)
              .set({ amount: op.value, version: op.version, ...updated(stamp) })
              .where(and(eq(t.yearMonth, op.key), eq(t.version, op.version - 1)));
          case "delete":
            return this.db.delete(t).where(eq(t.yearMonth, op.key));
        }
      }),
    );
  }

  async findBalanceVersions(keys: readonly string[]) {
    if (keys.length === 0) return new Map<string, number>();
    const t = accountBalancesTable;
    const conditions = keys.map((key) => {
      const { accountId, date } = parseBalanceKey(key);
      return and(eq(t.accountId, accountId), eq(t.recordedOn, date));
    });
    const rows = await this.db
      .select({ accountId: t.accountId, date: t.recordedOn, version: t.version })
      .from(t)
      .where(or(...conditions));
    return new Map(rows.map((r) => [`${r.accountId}|${r.date}`, r.version]));
  }

  async applyBalances(operations: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    const t = accountBalancesTable;
    await this.runBatch(
      operations.map((op): Statement => {
        const { accountId, date } = parseBalanceKey(op.key);
        const key = and(eq(t.accountId, accountId), eq(t.recordedOn, date));
        switch (op.kind) {
          case "insert":
            return this.db.insert(t).values({
              accountId,
              recordedOn: date,
              amount: op.value,
              version: op.version,
              ...created(stamp),
            });
          case "update":
            return this.db
              .update(t)
              .set({ amount: op.value, version: op.version, ...updated(stamp) })
              .where(and(key, eq(t.version, op.version - 1)));
          case "delete":
            return this.db.delete(t).where(key);
        }
      }),
    );
  }

  async findMemoVersions(months: readonly string[]) {
    if (months.length === 0) return new Map<string, number>();
    const t = monthlyMemosTable;
    const rows = await this.db
      .select({ key: t.yearMonth, version: t.version })
      .from(t)
      .where(inArray(t.yearMonth, [...months]));
    return new Map(rows.map((r) => [r.key, r.version]));
  }

  async applyMemos(operations: readonly PlannedOperation<string>[], stamp: AuditStamp) {
    const t = monthlyMemosTable;
    await this.runBatch(
      operations.map((op): Statement => {
        switch (op.kind) {
          case "insert":
            return this.db.insert(t).values({
              yearMonth: op.key,
              body: op.value,
              version: op.version,
              ...created(stamp),
            });
          case "update":
            return this.db
              .update(t)
              .set({ body: op.value, version: op.version, ...updated(stamp) })
              .where(and(eq(t.yearMonth, op.key), eq(t.version, op.version - 1)));
          case "delete":
            return this.db.delete(t).where(eq(t.yearMonth, op.key));
        }
      }),
    );
  }

  async listCategories(): Promise<CategoryRecord[]> {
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

  async insertCategory(category: CategoryRecord, stamp: AuditStamp) {
    await this.db.insert(expenseCategoriesTable).values({ ...category, ...created(stamp) });
  }

  async updateCategory(category: CategoryRecord, expectedVersion: number, stamp: AuditStamp) {
    const t = expenseCategoriesTable;
    const result = await this.db
      .update(t)
      .set({
        name: category.name,
        isActive: category.isActive,
        sortOrder: category.sortOrder,
        version: category.version,
        ...updated(stamp),
      })
      .where(and(eq(t.id, category.id), eq(t.version, expectedVersion)))
      .returning({ id: t.id });
    return result.length > 0;
  }

  async updateCategorySortOrders(
    orders: readonly { readonly id: string; readonly sortOrder: number }[],
    stamp: AuditStamp,
  ) {
    const t = expenseCategoriesTable;
    await this.runBatch(
      orders.map(
        (order): Statement =>
          this.db
            .update(t)
            .set({ sortOrder: order.sortOrder, ...updated(stamp) })
            .where(eq(t.id, order.id)),
      ),
    );
  }

  async listAccounts(): Promise<AccountRecord[]> {
    const t = accountsTable;
    return this.db
      .select({ id: t.id, name: t.name, version: t.version })
      .from(t)
      .orderBy(asc(t.sortOrder));
  }

  async renameAccount(accountId: string, name: string, expectedVersion: number, stamp: AuditStamp) {
    const t = accountsTable;
    const result = await this.db
      .update(t)
      .set({ name, version: expectedVersion + 1, ...updated(stamp) })
      .where(and(eq(t.id, accountId), eq(t.version, expectedVersion)))
      .returning({ id: t.id });
    return result.length > 0;
  }
}
