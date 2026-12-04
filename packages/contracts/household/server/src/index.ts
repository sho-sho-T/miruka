import type {
  AssetOverviewDto,
  CategoryDto,
  HouseholdCommand,
  HouseholdError,
  HouseholdQuery,
  HouseholdQueryType,
  MonthDetailDto,
  MonthlyReviewIndexItemDto,
  MonthlyReviewStateDto,
  MonthlyTrendDto,
} from "@contracts/household-public";
import type { CommandBus, Context } from "@contracts/shared-kernel/server";
import type { ResultAsync } from "neverthrow";

export interface HouseholdCommandBus extends CommandBus<HouseholdCommand, HouseholdError> {
  execute(command: HouseholdCommand, context: Context): ResultAsync<void, HouseholdError>;
}

export interface HouseholdQueryResultMap {
  [HouseholdQueryType.GetMonthDetail]: MonthDetailDto;
  [HouseholdQueryType.GetMonthlyTrend]: MonthlyTrendDto;
  [HouseholdQueryType.GetAssetOverview]: AssetOverviewDto;
  [HouseholdQueryType.GetCategories]: readonly CategoryDto[];
  [HouseholdQueryType.GetMonthlyReview]: MonthlyReviewStateDto;
  [HouseholdQueryType.ListMonthlyReviews]: readonly MonthlyReviewIndexItemDto[];
}

/** クエリの種類ごとに戻り値の型が決まるバス */
export interface HouseholdQueryBus {
  execute<TQuery extends HouseholdQuery>(
    query: TQuery,
    context: Context,
  ): ResultAsync<HouseholdQueryResultMap[TQuery["queryType"]], HouseholdError>;
}
