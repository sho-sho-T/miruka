import type {
  AccountDto,
  BalanceRecordDto,
  CategoryDto,
  CategoryExpenseDto,
  DailyExpenseDto,
  IncomeDto,
  MemoDto,
} from "@contracts/household-public";

export interface MonthlyDailyTotal {
  readonly month: string;
  readonly total: number;
  readonly enteredDays: number;
}

export interface HouseholdReadRepository {
  listCategories(): Promise<CategoryDto[]>;
  listAccounts(): Promise<AccountDto[]>;
  /** 期間内（両端を含む）の日別支出 */
  listDailyExpenses(fromDate: string, toDate: string): Promise<DailyExpenseDto[]>;
  /** 期間内（両端の月を含む）の月ごとの日別支出の合計と入力日数 */
  sumDailyExpensesByMonth(fromMonth: string, toMonth: string): Promise<MonthlyDailyTotal[]>;
  listCategoryExpenses(
    fromMonth: string,
    toMonth: string,
  ): Promise<(CategoryExpenseDto & { readonly month: string })[]>;
  listIncomes(fromMonth: string, toMonth: string): Promise<IncomeDto[]>;
  findMemo(month: string): Promise<MemoDto | null>;
  /** すべての残高記録（新しい順） */
  listBalances(): Promise<BalanceRecordDto[]>;
}
