import type {
  AccountDto,
  BalanceRecordDto,
  CategoryDto,
  CategoryExpenseDto,
  DailyExpenseDto,
  IncomeDto,
  MemoDto,
  MonthlyReviewIndexItemDto,
  ReviewContentDto,
  ReviewFactsDto,
} from "@contracts/household-public";

export interface MonthlyDailyTotal {
  readonly month: string;
  readonly total: number;
  readonly enteredDays: number;
}

/** 保存されているレビュー（本文は保存時に検証済み） */
export interface StoredReview {
  readonly month: string;
  readonly content: ReviewContentDto;
  readonly facts: ReviewFactsDto;
  readonly inputHash: string;
  readonly model: string;
  readonly generatedAt: string;
  readonly generatedByName: string | null;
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
  listMemos(fromMonth: string, toMonth: string): Promise<MemoDto[]>;
  findReview(month: string): Promise<StoredReview | null>;
  /** レビューがある月の一覧（新しい月から） */
  listReviews(): Promise<MonthlyReviewIndexItemDto[]>;
  /** その月のレビューを作成中か（startedAfter より前に始まったものは無効とみなす） */
  hasRunningReviewGeneration(month: string, startedAfter: string): Promise<boolean>;
  /** since 以降に始めたレビュー作成の回数（失敗も含む） */
  countReviewGenerationsSince(since: string): Promise<number>;
  /** すべての残高記録（新しい順） */
  listBalances(): Promise<BalanceRecordDto[]>;
  /** いちばん古い記録（日別支出・カテゴリ別支出・収入・残高・メモ）の月。記録が無ければ null */
  findFirstRecordedMonth(): Promise<string | null>;
}
