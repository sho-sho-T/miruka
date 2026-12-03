import type {
  AccountRecord,
  AuditStamp,
  CategoryRecord,
  HouseholdWriteRepository,
  PlannedOperation,
} from "@modules/household-write-model";

interface Row<T> {
  value: T;
  version: number;
  createdBy: string;
  updatedBy: string;
}

function applyTo<T>(
  table: Map<string, Row<T>>,
  operations: readonly PlannedOperation<T>[],
  stamp: AuditStamp,
) {
  for (const op of operations) {
    if (op.kind === "delete") {
      table.delete(op.key);
    } else {
      const createdBy = table.get(op.key)?.createdBy ?? stamp.userId;
      table.set(op.key, {
        value: op.value,
        version: op.version,
        createdBy,
        updatedBy: stamp.userId,
      });
    }
  }
}

function versionsOf<T>(table: Map<string, Row<T>>, keys: readonly string[]) {
  const result = new Map<string, number>();
  for (const key of keys) {
    const row = table.get(key);
    if (row) result.set(key, row.version);
  }
  return result;
}

/** テスト用のメモリ上のリポジトリ */
export class InMemoryHouseholdWriteRepository implements HouseholdWriteRepository {
  readonly daily = new Map<string, Row<number>>();
  readonly categoryExpenses = new Map<string, Row<number>>();
  readonly incomes = new Map<string, Row<number>>();
  readonly balances = new Map<string, Row<number>>();
  readonly memos = new Map<string, Row<string>>();
  categories: CategoryRecord[] = [
    { id: "food", name: "食費", sortOrder: 1, isActive: true, version: 1 },
    { id: "housing", name: "住居費", sortOrder: 2, isActive: true, version: 1 },
  ];
  accounts: AccountRecord[] = [
    { id: "main", name: "メイン", version: 1 },
    { id: "savings", name: "貯蓄用", version: 1 },
  ];

  async findDailyExpenseVersions(dates: readonly string[]) {
    return versionsOf(this.daily, dates);
  }
  async applyDailyExpenses(ops: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    applyTo(this.daily, ops, stamp);
  }
  async findCategoryExpenseVersions(month: string, ids: readonly string[]) {
    const versions = versionsOf(
      this.categoryExpenses,
      ids.map((id) => `${month}|${id}`),
    );
    return new Map([...versions].map(([key, v]) => [key.split("|")[1]!, v]));
  }
  async applyCategoryExpenses(
    month: string,
    ops: readonly PlannedOperation<number>[],
    stamp: AuditStamp,
  ) {
    applyTo(
      this.categoryExpenses,
      ops.map((op) => ({ ...op, key: `${month}|${op.key}` })),
      stamp,
    );
  }
  async findIncomeVersions(months: readonly string[]) {
    return versionsOf(this.incomes, months);
  }
  async applyIncomes(ops: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    applyTo(this.incomes, ops, stamp);
  }
  async findBalanceVersions(keys: readonly string[]) {
    return versionsOf(this.balances, keys);
  }
  async applyBalances(ops: readonly PlannedOperation<number>[], stamp: AuditStamp) {
    applyTo(this.balances, ops, stamp);
  }
  async findMemoVersions(months: readonly string[]) {
    return versionsOf(this.memos, months);
  }
  async applyMemos(ops: readonly PlannedOperation<string>[], stamp: AuditStamp) {
    applyTo(this.memos, ops, stamp);
  }
  async listCategories() {
    return [...this.categories];
  }
  async insertCategory(category: CategoryRecord) {
    this.categories.push(category);
  }
  async updateCategory(category: CategoryRecord, expectedVersion: number) {
    const index = this.categories.findIndex((c) => c.id === category.id);
    if (index < 0 || this.categories[index]!.version !== expectedVersion) return false;
    this.categories[index] = category;
    return true;
  }
  async updateCategorySortOrders(orders: readonly { id: string; sortOrder: number }[]) {
    this.categories = this.categories.map((c) => ({
      ...c,
      sortOrder: orders.find((o) => o.id === c.id)?.sortOrder ?? c.sortOrder,
    }));
  }
  async listAccounts() {
    return [...this.accounts];
  }
  async renameAccount(accountId: string, name: string, expectedVersion: number) {
    const index = this.accounts.findIndex((a) => a.id === accountId);
    if (index < 0 || this.accounts[index]!.version !== expectedVersion) return false;
    this.accounts[index] = { ...this.accounts[index]!, name, version: expectedVersion + 1 };
    return true;
  }
}
