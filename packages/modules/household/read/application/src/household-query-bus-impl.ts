import {
  HouseholdQueryType,
  HouseholdUnauthorizedError,
  UnknownHouseholdOperationError,
  addMonths,
  firstDayOfMonth,
  lastDayOfMonth,
  monthRange,
  todayInTokyo,
  type AssetOverviewDto,
  type CategoryDto,
  type GetAssetOverviewQuery,
  type GetMonthDetailQuery,
  type GetMonthlyTrendQuery,
  type HouseholdError,
  type HouseholdQuery,
  type MonthDetailDto,
  type MonthlyTrendDto,
} from "@contracts/household-public";
import type { HouseholdQueryBus, HouseholdQueryResultMap } from "@contracts/household-server";
import type { Context } from "@contracts/shared-kernel/server";
import {
  buildCategoryBreakdown,
  buildCategoryTrend,
  computeLatestBalances,
  computeMonthEndBalances,
  summarizeMonth,
  type HouseholdReadRepository,
} from "@modules/household-read-model";
import { ResultAsync, errAsync } from "neverthrow";

export type Clock = () => Date;

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}

export class HouseholdQueryBusImpl implements HouseholdQueryBus {
  constructor(
    private readonly repository: HouseholdReadRepository,
    private readonly clock: Clock = () => new Date(),
  ) {}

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
      monthEnds: computeMonthEndBalances({
        months: monthRange(endMonth, months),
        accounts,
        records: history,
      }),
      history,
    };
  }
}
