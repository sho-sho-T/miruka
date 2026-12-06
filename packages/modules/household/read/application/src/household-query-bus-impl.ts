import {
  HouseholdQueryType,
  HouseholdUnauthorizedError,
  REVIEW_DAILY_LIMIT,
  REVIEW_LOCK_SECONDS,
  UnknownHouseholdOperationError,
  addMonths,
  firstDayOfMonth,
  lastDayOfMonth,
  monthRange,
  assetTrend,
  ASSET_TREND_MONTHS,
  todayInTokyo,
  type AssetOverviewDto,
  type CategoryDto,
  type FirstRecordedMonthDto,
  type GetAssetOverviewQuery,
  type GetMonthDetailQuery,
  type GetMonthlyReviewQuery,
  type GetMonthlyTrendQuery,
  type GetRecordExportQuery,
  type HouseholdError,
  type HouseholdQuery,
  type MonthDetailDto,
  type MonthlyReviewIndexItemDto,
  type MonthlyReviewStateDto,
  type MonthlyTrendDto,
  type RecordExportDto,
  type ReviewGeneratorKind,
} from "@contracts/household-public";
import type { HouseholdQueryBus, HouseholdQueryResultMap } from "@contracts/household-server";
import type { Context } from "@contracts/shared-kernel/server";
import {
  buildCategoryBreakdown,
  buildCategoryTrend,
  buildRecordExport,
  canGenerateReview,
  computeLatestBalances,
  computeMonthEndBalances,
  reviewMissingNotes,
  summarizeMonth,
  type HouseholdReadRepository,
} from "@modules/household-read-model";
import { ResultAsync, errAsync } from "neverthrow";

import { ReviewFactsService } from "./review-facts-service";

export type Clock = () => Date;

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}

export interface HouseholdQueryBusOptions {
  /** AI レビューを書く仕組み。画面に「使える / 未設定 / サンプル」を伝える */
  readonly reviewGenerator?: ReviewGeneratorKind;
}

export class HouseholdQueryBusImpl implements HouseholdQueryBus {
  private readonly reviewFacts: ReviewFactsService;
  private readonly reviewGenerator: ReviewGeneratorKind;

  constructor(
    private readonly repository: HouseholdReadRepository,
    private readonly clock: Clock = () => new Date(),
    options: HouseholdQueryBusOptions = {},
  ) {
    this.reviewFacts = new ReviewFactsService(repository, clock);
    this.reviewGenerator = options.reviewGenerator ?? "none";
  }

  execute<TQuery extends HouseholdQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<HouseholdQueryResultMap[TQuery["queryType"]], HouseholdError> {
    if (context.kind !== "protected") return errAsync(new HouseholdUnauthorizedError());
    const run = (): Promise<unknown> | null => {
      switch (query.queryType) {
        case HouseholdQueryType.GetMonthDetail:
          return this.getMonthDetail(query as GetMonthDetailQuery);
        case HouseholdQueryType.GetMonthlyTrend:
          return this.getMonthlyTrend(query as GetMonthlyTrendQuery);
        case HouseholdQueryType.GetAssetOverview:
          return this.getAssetOverview(query as GetAssetOverviewQuery);
        case HouseholdQueryType.GetCategories:
          return this.getCategories();
        case HouseholdQueryType.GetMonthlyReview:
          return this.getMonthlyReview(query as GetMonthlyReviewQuery);
        case HouseholdQueryType.ListMonthlyReviews:
          return this.listMonthlyReviews();
        case HouseholdQueryType.GetFirstRecordedMonth:
          return this.getFirstRecordedMonth();
        case HouseholdQueryType.GetRecordExport:
          return this.getRecordExport(query as GetRecordExportQuery);
        default:
          return null;
      }
    };
    const promise = run();
    if (!promise) return errAsync(new UnknownHouseholdOperationError(query.queryType));
    return ResultAsync.fromSafePromise(promise) as ResultAsync<
      HouseholdQueryResultMap[TQuery["queryType"]],
      HouseholdError
    >;
  }

  private today(): string {
    return todayInTokyo(this.clock());
  }

  private async getCategories(): Promise<readonly CategoryDto[]> {
    return this.repository.listCategories();
  }

  private async listMonthlyReviews(): Promise<readonly MonthlyReviewIndexItemDto[]> {
    return this.repository.listReviews();
  }

  private async getFirstRecordedMonth(): Promise<FirstRecordedMonthDto> {
    return { month: await this.repository.findFirstRecordedMonth() };
  }

  private async getRecordExport({
    fromMonth,
    toMonth,
  }: GetRecordExportQuery): Promise<RecordExportDto> {
    const [categories, accounts, dailyExpenses, categoryExpenses, incomes, memos, balances] =
      await Promise.all([
        this.repository.listCategories(),
        this.repository.listAccounts(),
        this.repository.listDailyExpenses(firstDayOfMonth(fromMonth), lastDayOfMonth(toMonth)),
        this.repository.listCategoryExpenses(fromMonth, toMonth),
        this.repository.listIncomes(fromMonth, toMonth),
        this.repository.listMemos(fromMonth, toMonth),
        this.repository.listBalances(),
      ]);
    return buildRecordExport({
      fromMonth,
      toMonth,
      today: this.today(),
      categories,
      accounts,
      dailyExpenses,
      categoryExpenses,
      incomes,
      memos,
      balances,
    });
  }

  private async getMonthlyReview({ month }: GetMonthlyReviewQuery): Promise<MonthlyReviewStateDto> {
    const now = this.clock().getTime();
    const [{ facts, inputHash, olderPremisesHashes }, stored, inProgress, usedToday] =
      await Promise.all([
        this.reviewFacts.build(month),
        this.repository.findReview(month),
        this.repository.hasRunningReviewGeneration(
          month,
          new Date(now - REVIEW_LOCK_SECONDS * 1000).toISOString(),
        ),
        this.repository.countReviewGenerationsSince(new Date(now - 86_400_000).toISOString()),
      ]);
    const isStale = stored !== null && stored.inputHash !== inputHash;
    return {
      month,
      review: stored
        ? {
            month: stored.month,
            content: stored.content,
            facts: stored.facts,
            model: stored.model,
            generatedAt: stored.generatedAt,
            generatedByName: stored.generatedByName,
          }
        : null,
      isStale,
      staleReason: !isStale
        ? null
        : olderPremisesHashes.includes(stored.inputHash)
          ? "premises"
          : "records",
      canGenerate: canGenerateReview(facts),
      missing: reviewMissingNotes(facts),
      generator: this.reviewGenerator,
      inProgress,
      remainingToday: Math.max(0, REVIEW_DAILY_LIMIT - usedToday),
    };
  }

  private async getMonthDetail({ month }: GetMonthDetailQuery): Promise<MonthDetailDto> {
    const today = this.today();
    const previousMonth = addMonths(month, -1);
    const [categories, daily, categoryExpenses, incomes, memo] = await Promise.all([
      this.repository.listCategories(),
      this.repository.listDailyExpenses(firstDayOfMonth(previousMonth), lastDayOfMonth(month)),
      this.repository.listCategoryExpenses(previousMonth, month),
      this.repository.listIncomes(previousMonth, month),
      this.repository.findMemo(month),
    ]);

    const dailyOf = (m: string) => daily.filter((d) => d.date.startsWith(`${m}-`));
    const categoryOf = (m: string) => categoryExpenses.filter((c) => c.month === m);
    const incomeOf = (m: string) => incomes.find((i) => i.month === m) ?? null;
    const summarize = (m: string) =>
      summarizeMonth({
        month: m,
        today,
        income: incomeOf(m)?.amount ?? null,
        daily: {
          total: dailyOf(m).reduce((t, d) => t + d.amount, 0),
          enteredDays: dailyOf(m).length,
        },
        categoryAmounts: categoryOf(m),
        categories,
      });

    const current = categoryOf(month);
    return {
      month,
      today,
      categories,
      dailyExpenses: dailyOf(month),
      categoryExpenses: current.map(({ month: _month, ...rest }) => rest),
      income: incomeOf(month),
      memo,
      summary: summarize(month),
      previousSummary: summarize(previousMonth),
      breakdown: buildCategoryBreakdown({
        categories,
        current,
        previous: categoryOf(previousMonth),
      }),
    };
  }

  private async getMonthlyTrend({
    endMonth,
    months,
  }: GetMonthlyTrendQuery): Promise<MonthlyTrendDto> {
    const today = this.today();
    const range = monthRange(endMonth, months);
    const from = range[0]!;
    const [categories, dailyTotals, categoryExpenses, incomes] = await Promise.all([
      this.repository.listCategories(),
      this.repository.sumDailyExpensesByMonth(from, endMonth),
      this.repository.listCategoryExpenses(from, endMonth),
      this.repository.listIncomes(from, endMonth),
    ]);
    const categoryByMonth = groupBy(categoryExpenses, (c) => c.month);

    return {
      endMonth,
      months: range.map((month) => {
        const daily = dailyTotals.find((d) => d.month === month);
        return summarizeMonth({
          month,
          today,
          income: incomes.find((i) => i.month === month)?.amount ?? null,
          daily: { total: daily?.total ?? 0, enteredDays: daily?.enteredDays ?? 0 },
          categoryAmounts: categoryByMonth.get(month) ?? [],
          categories,
        });
      }),
      categories: buildCategoryTrend({ months: range, categories, expenses: categoryExpenses }),
    };
  }

  private async getAssetOverview({
    endMonth,
    months,
  }: GetAssetOverviewQuery): Promise<AssetOverviewDto> {
    const today = this.today();
    const [accounts, history] = await Promise.all([
      this.repository.listAccounts(),
      this.repository.listBalances(),
    ]);
    const latest = computeLatestBalances({ accounts, records: history, today });
    const [previousMonthEnd] = computeMonthEndBalances({
      months: [addMonths(today.slice(0, 7), -1)],
      accounts,
      records: history,
    });
    const changeFromPreviousMonthEnd =
      latest.total !== null && previousMonthEnd!.total !== null
        ? latest.total - previousMonthEnd!.total
        : null;

    return {
      today,
      endMonth,
      accounts,
      latest,
      previousMonthEnd: previousMonthEnd!,
      changeFromPreviousMonthEnd,
      trend: assetTrend(
        computeMonthEndBalances({
          months: monthRange(endMonth, ASSET_TREND_MONTHS),
          accounts,
          records: history,
        }),
      ),
      monthEnds: computeMonthEndBalances({
        months: monthRange(endMonth, months),
        accounts,
        records: history,
      }),
      history,
    };
  }
}
