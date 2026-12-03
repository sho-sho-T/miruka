import type { AccountKind } from "./schemas";

/** 監査情報。updatedByName はユーザーの表示名（不明なら null） */
export interface AuditDto {
  readonly version: number;
  readonly updatedAt: string;
  readonly updatedByName: string | null;
}

export interface CategoryDto {
  readonly id: string;
  readonly name: string;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly version: number;
}

export interface AccountDto {
  readonly id: string;
  readonly kind: AccountKind;
  readonly name: string;
  readonly sortOrder: number;
  readonly version: number;
}

export interface DailyExpenseDto extends AuditDto {
  readonly date: string;
  readonly amount: number;
}

export interface CategoryExpenseDto extends AuditDto {
  readonly categoryId: string;
  readonly amount: number;
}

export interface IncomeDto extends AuditDto {
  readonly month: string;
  readonly amount: number;
}

export interface MemoDto extends AuditDto {
  readonly month: string;
  readonly body: string;
}

/**
 * 支出入力の状態
 * - empty: 日別もカテゴリ別も未入力
 * - partial: 入力途中（未入力の日・カテゴリが残っている、または合計が一致しない）
 * - complete: 月が終わり、全日・全カテゴリが入力済みで、合計が一致している
 */
export type EntryStatus = "empty" | "partial" | "complete";

export interface MonthSummaryDto {
  readonly month: string;
  /** 共通口座への入金合計。未入力なら null */
  readonly income: number | null;
  /** 月間支出合計（日別支出の合計）。1日も入力が無ければ null */
  readonly expense: number | null;
  /** 収支 = income − expense。どちらかが未入力なら null */
  readonly balance: number | null;
  readonly daysInMonth: number;
  /** 入力済みの日数 */
  readonly dailyEnteredDays: number;
  /** 入力が期待される日数（過去の月は全日、今月は今日まで） */
  readonly dailyExpectedDays: number;
  /** カテゴリ別支出の合計。1件も入力が無ければ null */
  readonly categoryTotal: number | null;
  readonly categoryEnteredCount: number;
  /** 入力が期待されるカテゴリ数（有効なカテゴリ + 無効でも金額が入っているカテゴリ） */
  readonly categoryExpectedCount: number;
  /** 差額 = expense − categoryTotal。どちらかが未入力なら null */
  readonly difference: number | null;
  readonly status: EntryStatus;
  /** 月が終わっているか */
  readonly isClosed: boolean;
  /** 収入・支出とも入力が完了しており、確定した収支として扱えるか */
  readonly isFinal: boolean;
}

export interface CategoryBreakdownItemDto {
  readonly categoryId: string;
  readonly name: string;
  readonly isActive: boolean;
  /** 未入力なら null */
  readonly amount: number | null;
  readonly previousAmount: number | null;
  /** カテゴリ合計に対する割合（0〜1）。金額かカテゴリ合計が無ければ null */
  readonly share: number | null;
}

export interface MonthDetailDto {
  readonly month: string;
  readonly today: string;
  readonly categories: readonly CategoryDto[];
  /** 対象月の入力済みの日別支出（日付順） */
  readonly dailyExpenses: readonly DailyExpenseDto[];
  readonly categoryExpenses: readonly CategoryExpenseDto[];
  readonly income: IncomeDto | null;
  readonly memo: MemoDto | null;
  readonly summary: MonthSummaryDto;
  readonly previousSummary: MonthSummaryDto;
  /** 表示対象のカテゴリ（有効なもの + 当月か前月に金額があるもの）を表示順に並べたもの */
  readonly breakdown: readonly CategoryBreakdownItemDto[];
}

/** 1カテゴリ分の月ごとの支出 */
export interface CategoryTrendDto {
  readonly categoryId: string;
  readonly name: string;
  readonly isActive: boolean;
  /** MonthlyTrendDto.months と同じ並び。未入力なら null */
  readonly amounts: readonly (number | null)[];
}

export interface MonthlyTrendDto {
  readonly endMonth: string;
  /** 古い順 */
  readonly months: readonly MonthSummaryDto[];
  /** 表示対象のカテゴリ（有効なもの + 期間内に金額があるもの）を表示順に並べたもの */
  readonly categories: readonly CategoryTrendDto[];
}

export interface BalanceRecordDto extends AuditDto {
  readonly accountId: string;
  readonly date: string;
  readonly amount: number;
}

export interface BalancePointDto {
  readonly accountId: string;
  readonly date: string;
  readonly amount: number;
}

export interface MonthEndBalanceDto {
  readonly month: string;
  /** 月末日の記録。記録日が月末日でなければ未登録（null）として扱う */
  readonly balances: readonly { readonly accountId: string; readonly amount: number | null }[];
  /** 全口座の月末残高が揃っているときだけ合計を出す */
  readonly total: number | null;
  /** 前月末からの増減。両月とも合計が確定しているときだけ */
  readonly change: number | null;
}

export interface LatestBalancesDto {
  readonly records: readonly {
    readonly accountId: string;
    readonly record: BalancePointDto | null;
  }[];
  /** 全口座の記録があるときだけ合計を出す */
  readonly total: number | null;
  readonly missingAccountIds: readonly string[];
  /** 口座によって記録日が異なる */
  readonly datesDiffer: boolean;
}

export interface AssetOverviewDto {
  readonly today: string;
  readonly endMonth: string;
  readonly accounts: readonly AccountDto[];
  /** 今日時点での各口座の最新の記録 */
  readonly latest: LatestBalancesDto;
  /** 今日から見た前月末の残高 */
  readonly previousMonthEnd: MonthEndBalanceDto;
  /** 最新の合計 − 前月末の合計。どちらかが確定していなければ null */
  readonly changeFromPreviousMonthEnd: number | null;
  /** endMonth までの月末残高（古い順） */
  readonly monthEnds: readonly MonthEndBalanceDto[];
  /** すべての残高記録（新しい順） */
  readonly history: readonly BalanceRecordDto[];
}
