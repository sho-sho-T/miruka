import { querySchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import { TrendMonthsSchema, YearMonthSchema } from "./schemas";

export enum HouseholdQueryType {
  GetMonthDetail = "GetMonthDetail",
  GetMonthlyTrend = "GetMonthlyTrend",
  GetAssetOverview = "GetAssetOverview",
  GetCategories = "GetCategories",
  GetMonthlyReview = "GetMonthlyReview",
  ListMonthlyReviews = "ListMonthlyReviews",
}

export const GetMonthDetailQuerySchema = querySchema(HouseholdQueryType.GetMonthDetail).extend({
  month: YearMonthSchema,
});
export type GetMonthDetailQuery = z.infer<typeof GetMonthDetailQuerySchema>;

export const GetMonthlyTrendQuerySchema = querySchema(HouseholdQueryType.GetMonthlyTrend).extend({
  endMonth: YearMonthSchema,
  months: TrendMonthsSchema,
});
export type GetMonthlyTrendQuery = z.infer<typeof GetMonthlyTrendQuerySchema>;

export const GetAssetOverviewQuerySchema = querySchema(HouseholdQueryType.GetAssetOverview).extend({
  endMonth: YearMonthSchema,
  months: TrendMonthsSchema,
});
export type GetAssetOverviewQuery = z.infer<typeof GetAssetOverviewQuerySchema>;

export const GetCategoriesQuerySchema = querySchema(HouseholdQueryType.GetCategories);
export type GetCategoriesQuery = z.infer<typeof GetCategoriesQuerySchema>;

export const GetMonthlyReviewQuerySchema = querySchema(HouseholdQueryType.GetMonthlyReview).extend({
  month: YearMonthSchema,
});
export type GetMonthlyReviewQuery = z.infer<typeof GetMonthlyReviewQuerySchema>;

export const ListMonthlyReviewsQuerySchema = querySchema(HouseholdQueryType.ListMonthlyReviews);
export type ListMonthlyReviewsQuery = z.infer<typeof ListMonthlyReviewsQuerySchema>;

export type HouseholdQuery =
  | GetMonthDetailQuery
  | GetMonthlyTrendQuery
  | GetAssetOverviewQuery
  | GetCategoriesQuery
  | GetMonthlyReviewQuery
  | ListMonthlyReviewsQuery;
