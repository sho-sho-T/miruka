import {
  firstDayOfMonth,
  lastDayOfMonth,
  PREMISES_VERSION,
  todayInTokyo,
  type ReviewFactsDto,
} from "@contracts/household-public";
import {
  buildReviewFacts,
  hashReviewMaterial,
  reviewWindow,
  type HouseholdReadRepository,
} from "@modules/household-read-model";

export interface ReviewFactsResult {
  readonly facts: ReviewFactsDto;
  /** 材料（記録・メモ）のハッシュ */
  readonly inputHash: string;
  /**
   * 記録だけのハッシュ（前提の版ごと。新しい版から 0 = 前提の導入前まで）。
   * 保存済みのレビューのハッシュがこのどれかと同じなら、記録は変わっておらず、前提だけが新しくなっている
   */
  readonly olderPremisesHashes: readonly string[];
}

/**
 * AI 家計レビューの材料を DB から集め、事実（計算済みの数値）にまとめる。
 * レビューの作成（write 側）と、「作成後に記録が変わったか」の判定（read 側）の両方で使う。
 */
export class ReviewFactsService {
  constructor(
    private readonly repository: HouseholdReadRepository,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async build(month: string): Promise<ReviewFactsResult> {
    const from = reviewWindow(month)[0]!;
    const [
      categories,
      accounts,
      dailyExpenses,
      dailyTotals,
      categoryExpenses,
      incomes,
      memos,
      balances,
    ] = await Promise.all([
      this.repository.listCategories(),
      this.repository.listAccounts(),
      this.repository.listDailyExpenses(firstDayOfMonth(month), lastDayOfMonth(month)),
      this.repository.sumDailyExpensesByMonth(from, month),
      this.repository.listCategoryExpenses(from, month),
      this.repository.listIncomes(from, month),
      this.repository.listMemos(from, month),
      this.repository.listBalances(),
    ]);
    const material = {
      month,
      today: todayInTokyo(this.clock()),
      categories,
      accounts,
      dailyExpenses,
      dailyTotals,
      categoryExpenses,
      incomes,
      memos,
      balances,
    };
    return {
      facts: buildReviewFacts(material),
      inputHash: hashReviewMaterial(material),
      olderPremisesHashes: Array.from({ length: PREMISES_VERSION }, (_, version) =>
        hashReviewMaterial(material, version),
      ),
    };
  }
}
