import type { PlannedOperation } from "./versioned";

/** 登録者・更新者と日時 */
export interface AuditStamp {
  readonly userId: string;
  readonly at: string;
}

export interface CategoryRecord {
  readonly id: string;
  readonly name: string;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly version: number;
}

export interface AccountRecord {
  readonly id: string;
  readonly name: string;
  readonly version: number;
}

/** 口座残高のキー */
export function balanceKey(accountId: string, date: string): string {
  return `${accountId}|${date}`;
}

export function parseBalanceKey(key: string): { accountId: string; date: string } {
  const index = key.lastIndexOf("|");
  return { accountId: key.slice(0, index), date: key.slice(index + 1) };
}

/**
 * 書き込み用リポジトリ。apply* は渡された操作を1トランザクションで実行する。
 * キーは daily: 日付, category: カテゴリID, balance: balanceKey()
 */
export interface HouseholdWriteRepository {
  findDailyExpenseVersions(dates: readonly string[]): Promise<Map<string, number>>;
  applyDailyExpenses(
    operations: readonly PlannedOperation<number>[],
    stamp: AuditStamp,
  ): Promise<void>;

  findCategoryExpenseVersions(
    month: string,
    categoryIds: readonly string[],
  ): Promise<Map<string, number>>;
  applyCategoryExpenses(
    month: string,
    operations: readonly PlannedOperation<number>[],
    stamp: AuditStamp,
  ): Promise<void>;

  findIncomeVersions(months: readonly string[]): Promise<Map<string, number>>;
  applyIncomes(operations: readonly PlannedOperation<number>[], stamp: AuditStamp): Promise<void>;

  findBalanceVersions(keys: readonly string[]): Promise<Map<string, number>>;
  applyBalances(operations: readonly PlannedOperation<number>[], stamp: AuditStamp): Promise<void>;

  findMemoVersions(months: readonly string[]): Promise<Map<string, number>>;
  applyMemos(operations: readonly PlannedOperation<string>[], stamp: AuditStamp): Promise<void>;

  listCategories(): Promise<CategoryRecord[]>;
  insertCategory(category: CategoryRecord, stamp: AuditStamp): Promise<void>;
  /** version が expectedVersion と一致するときだけ更新し、更新できたかを返す */
  updateCategory(
    category: CategoryRecord,
    expectedVersion: number,
    stamp: AuditStamp,
  ): Promise<boolean>;
  updateCategorySortOrders(
    orders: readonly { readonly id: string; readonly sortOrder: number }[],
    stamp: AuditStamp,
  ): Promise<void>;

  listAccounts(): Promise<AccountRecord[]>;
  /** version が expectedVersion と一致するときだけ更新し、更新できたかを返す */
  renameAccount(
    accountId: string,
    name: string,
    expectedVersion: number,
    stamp: AuditStamp,
  ): Promise<boolean>;
}
