import type { AccountKind, ReviewContentDto, ReviewGeneratorKind } from "./schemas";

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
  /**
   * 入金と支出の差 = income − expense（参考値）。どちらかが未入力なら null。
   * 入金は共通口座に入ったお金だけ、支出は個人の現金払いも含むので、黒字・赤字や貯蓄額を表さない
   */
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
  /** 入金・支出とも入力が完了しており、確定した月として扱えるか */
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

/** ある月末から基準の月末までの、共通資産（預金残高の合計）の増減 */
export interface AssetChangeDto {
  readonly startMonth: string;
  readonly startTotal: number;
  readonly change: number;
  /** 1か月あたりの増減（円に丸める） */
  readonly changePerMonth: number;
}

/**
 * 共通資産の中長期の増減。貯蓄の状況は単月ではなくこれで見る。
 * 預金残高の増減であり、カードの未引き落とし分を差し引いた純資産の増減ではない。
 */
export interface AssetTrendDto {
  /** 基準の月末（合計がそろっている、いちばん新しい月末） */
  readonly endMonth: string;
  readonly endTotal: number;
  readonly halfYear: AssetChangeDto | null;
  readonly year: AssetChangeDto | null;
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
  /** endMonth を基準にした、共通資産の半年・1年の増減。月末残高がそろっていなければ null */
  readonly trend: AssetTrendDto | null;
  /** endMonth までの月末残高（古い順） */
  readonly monthEnds: readonly MonthEndBalanceDto[];
  /** すべての残高記録（新しい順） */
  readonly history: readonly BalanceRecordDto[];
}

// ---------------------------------------------------------------------------
// AI 家計レビュー
// ---------------------------------------------------------------------------

export interface ReviewMonthTotalsDto {
  readonly month: string;
  readonly income: number | null;
  readonly expense: number | null;
  readonly balance: number | null;
}

/**
 * カテゴリの性格。過去の記録から機械的に判定する
 * - everyday: ほぼ毎月お金が出ていく（ふだんの生活費）
 * - occasional: 出ていく月のほうが少ない（結婚式・家具・旅行など、その月ならではの出費）
 * - unknown: 記録が少なく判定できない
 */
export type ReviewCategoryKind = "everyday" | "occasional" | "unknown";

export interface ReviewCategoryFactDto {
  readonly name: string;
  readonly amount: number | null;
  /** カテゴリ合計に対する割合（%・整数） */
  readonly sharePercent: number | null;
  readonly previousAmount: number | null;
  readonly lastYearAmount: number | null;
  /** 過去の月（対象月を除く）の中央値。記録が2か月未満なら null */
  readonly typicalAmount: number | null;
  /** amount − typicalAmount */
  readonly diffFromTypical: number | null;
  /** 過去の月のうち、このカテゴリの記録がある月数 */
  readonly recordedMonths: number;
  /** そのうち 1円以上の支出があった月数 */
  readonly spentMonths: number;
  readonly kind: ReviewCategoryKind;
  /** 対象月まで続けて増えている / 減っている月数（3か月以上のときだけ） */
  readonly streak: { readonly direction: "up" | "down"; readonly months: number } | null;
  /** 記録のある期間でいちばん大きい金額か */
  readonly isHighestInPeriod: boolean;
}

export interface ReviewDayGroupDto {
  readonly days: number;
  readonly total: number;
  readonly averagePerDay: number;
}

/**
 * AI に渡す「その月の事実」。数値はすべてここで計算済みのもので、AI には計算させない。
 * レビューと一緒に保存し、画面や印刷で「元にした数字」として見せる。
 */
export interface ReviewFactsDto {
  readonly month: string;
  readonly isClosed: boolean;
  readonly completeness: {
    readonly daysInMonth: number;
    readonly dailyEnteredDays: number;
    readonly categoryEnteredCount: number;
    readonly categoryExpectedCount: number;
    readonly hasIncome: boolean;
    readonly hasMonthEndAssets: boolean;
    /** 日別の合計 − カテゴリ別の合計 */
    readonly difference: number | null;
  };
  readonly totals: ReviewMonthTotalsDto;
  readonly previousMonth: ReviewMonthTotalsDto;
  /** 前年の同じ月。記録が無ければ null */
  readonly sameMonthLastYear: ReviewMonthTotalsDto | null;
  readonly history: {
    /** 対象月より前の、記録がある月（古い順・最大12か月） */
    readonly months: readonly (ReviewMonthTotalsDto & { readonly assetsTotal: number | null })[];
    /** 過去の月の支出の中央値 */
    readonly typicalExpense: number | null;
    readonly typicalIncome: number | null;
    /**
     * 対象月の入金が「いつもの月」より目立って多いときの差額（臨時の入金を含む可能性の目安）。
     * そうでなければ null。過去に保存したレビューには無い
     */
    readonly incomeAboveTypical?: number | null;
    /** 対象月の支出が、記録のある月の中で大きいほうから何番目か */
    readonly expenseRank: { readonly rank: number; readonly of: number } | null;
  };
  /** ふだんの支出と、この月ならではの支出。過去のカテゴリ別の記録が3か月未満なら null */
  readonly spending: {
    readonly everydayTotal: number;
    /** 同じカテゴリ群の、過去の月の合計の中央値 */
    readonly everydayTypical: number | null;
    readonly everydayDiff: number | null;
    readonly occasionalTotal: number;
    readonly occasionalCategoryNames: readonly string[];
    /** 判定に使った過去の月数 */
    readonly basisMonths: number;
  } | null;
  readonly categories: readonly ReviewCategoryFactDto[];
  readonly daily: {
    readonly enteredDays: number;
    /** 0円と記録した日数 */
    readonly noSpendDays: number;
    readonly averagePerDay: number;
    readonly topDays: readonly {
      readonly date: string;
      readonly weekday: string;
      readonly amount: number;
      readonly sharePercent: number;
    }[];
    readonly weekend: ReviewDayGroupDto;
    readonly weekday: ReviewDayGroupDto;
    /** 1〜15日の合計 */
    readonly firstHalfTotal: number;
    /** 16日〜月末の合計 */
    readonly secondHalfTotal: number;
    /**
     * 記録のある日の支出（日付順）。画面の図に使い、AI の資料には載せない。
     * 過去に保存したレビューには無い
     */
    readonly days?: readonly { readonly date: string; readonly amount: number }[];
  } | null;
  readonly assets: {
    readonly monthEndTotal: number | null;
    /** 前月末からの増減 */
    readonly change: number | null;
    /**
     * 資産の増減 −（入金 − 支出）。個人の現金払いとカードの引き落とし時期で生じる差で、記録の誤りを意味しない。
     * AI には渡さない（単月の差額は読み解く対象にしない）。過去に保存したレビューとの互換のために残している
     */
    readonly gapFromBalance: number | null;
    readonly accounts: readonly {
      readonly kind: AccountKind;
      readonly monthEnd: number | null;
      readonly change: number | null;
    }[];
    readonly changeOverHalfYear: number | null;
    readonly changeOverYear: number | null;
  };
  /** 対象月のメモ */
  readonly memo: string | null;
  /** 過去の月のメモ（新しい順・抜粋） */
  readonly pastMemos: readonly { readonly month: string; readonly body: string }[];
}

export interface MonthlyReviewDto {
  readonly month: string;
  readonly content: ReviewContentDto;
  /** レビューを作ったときの事実（元にした数字） */
  readonly facts: ReviewFactsDto;
  readonly model: string;
  readonly generatedAt: string;
  readonly generatedByName: string | null;
}

export interface MonthlyReviewStateDto {
  readonly month: string;
  readonly review: MonthlyReviewDto | null;
  /** レビューを作ったあとに、記録やメモが変わった、または数字の前提（読み方）が新しくなった */
  readonly isStale: boolean;
  /** 作り直せる理由。records: 記録やメモが変わった / premises: 記録は同じで、数字の前提だけが新しくなった */
  readonly staleReason: "records" | "premises" | null;
  /** レビューを作れるだけの記録があるか */
  readonly canGenerate: boolean;
  /** まだそろっていない記録（そろえてから作るとより確かな内容になる） */
  readonly missing: readonly string[];
  readonly generator: ReviewGeneratorKind;
  /** いま（相手が）作成中 */
  readonly inProgress: boolean;
  /** きょう、あと何回作れるか */
  readonly remainingToday: number;
}

export interface MonthlyReviewIndexItemDto {
  readonly month: string;
  readonly headline: string;
  readonly generatedAt: string;
  /**
   * 一覧に添える小さな図のための数字（レビューを作ったときの事実から）。
   * ふだん / ならではに分けられた月は、その2つ（カテゴリ別の合計）を使い、分けられなかった月は支出の合計だけを使う
   */
  readonly expense: number | null;
  readonly everydayTotal: number | null;
  readonly occasionalTotal: number | null;
}

// ---------------------------------------------------------------------------
// 推移・記録の書き出し
// ---------------------------------------------------------------------------

/** 期間のまとめ。月平均は「終わった月」だけで計算する（途中の月で平均が下がらないように） */
export interface PeriodSummaryDto {
  readonly fromMonth: string;
  readonly toMonth: string;
  readonly monthCount: number;
  /** 収入の合計。1か月も記録が無ければ null */
  readonly incomeTotal: number | null;
  /** 収入を記録した月数 */
  readonly incomeMonths: number;
  /** 支出（日別支出）の合計。1日も記録が無ければ null */
  readonly expenseTotal: number | null;
  /** 支出を1日以上記録した月数 */
  readonly expenseMonths: number;
  /** 入金と支出の差の合計（参考値）。入金・支出の両方がある月だけを足す */
  readonly balanceTotal: number | null;
  /** 収支を出せた月数 */
  readonly balanceMonths: number;
  /** 終わった月の入金の平均（臨時の入金を含む） */
  readonly averageIncome: number | null;
  /** 平均の分母（入金を記録した、終わった月の数） */
  readonly averageIncomeMonths: number;
  /** 終わった月の入金の中央値（いつもの月）。3か月未満なら null */
  readonly typicalIncome: number | null;
  /** 終わった月の支出の平均（一時的な大きな支出を含む） */
  readonly averageExpense: number | null;
  /** 平均の分母（支出を記録した、終わった月の数） */
  readonly averageExpenseMonths: number;
  /** 終わった月の支出の中央値（いつもの月）。3か月未満なら null */
  readonly typicalExpense: number | null;
  /** 期間の資産の増減。期間の初め（前月末）と終わりの、合計がそろっている月末で比べる */
  readonly assets: {
    readonly startMonth: string;
    readonly startTotal: number;
    readonly endMonth: string;
    readonly endTotal: number;
    readonly change: number;
    /** startMonth 末から endMonth 末までの月数 */
    readonly months: number;
    /** 1か月あたりの増減（円に丸める） */
    readonly changePerMonth: number;
  } | null;
}

export interface FirstRecordedMonthDto {
  /** いちばん古い記録（支出・収入・残高・メモ）の月。記録が無ければ null */
  readonly month: string | null;
}

export interface RecordExportCategoryDto {
  readonly name: string;
  readonly isActive: boolean;
  /** 期間の合計。1か月も記録が無ければ null */
  readonly total: number | null;
  /** 記録した月の平均 */
  readonly average: number | null;
  /** 期間のカテゴリ合計に対する割合（0〜1） */
  readonly share: number | null;
  readonly enteredMonths: number;
}

export interface RecordExportMonthDto {
  readonly summary: MonthSummaryDto;
  /** 今日までの全日。未入力は null */
  readonly days: readonly { readonly date: string; readonly amount: number | null }[];
  /** RecordExportDto.categories と同じ並び。未入力は null */
  readonly categoryAmounts: readonly (number | null)[];
  readonly monthEnd: {
    /** 口座の種類ごとの月末残高（月末日の記録が無ければ null） */
    readonly balances: readonly { readonly kind: AccountKind; readonly amount: number | null }[];
    readonly total: number | null;
    readonly change: number | null;
  };
  readonly memo: string | null;
}

/**
 * AI に渡すための、期間の記録。記録した人の名前と口座の名前は含めない（口座は種類だけ）。
 */
export interface RecordExportDto {
  readonly fromMonth: string;
  readonly toMonth: string;
  readonly today: string;
  readonly summary: PeriodSummaryDto;
  readonly accountKinds: readonly AccountKind[];
  /** 表示対象のカテゴリ（有効なもの + 期間内に金額があるもの）を表示順に */
  readonly categories: readonly RecordExportCategoryDto[];
  /** 古い順 */
  readonly months: readonly RecordExportMonthDto[];
}
