import { querySchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import { monthsBetween } from "./period";
import { MAX_PERIOD_MONTHS, PeriodMonthsSchema, YearMonthSchema } from "./schemas";

export enum HouseholdQueryType {
  GetMonthDetail = "GetMonthDetail",
  GetMonthlyTrend = "GetMonthlyTrend",
  GetAssetOverview = "GetAssetOverview",
  GetCategories = "GetCategories",
  GetMonthlyReview = "GetMonthlyReview",
  ListMonthlyReviews = "ListMonthlyReviews",
  GetFirstRecordedMonth = "GetFirstRecordedMonth",
  GetRecordExport = "GetRecordExport",
}

export const GetMonthDetailQuerySchema = querySchema(HouseholdQueryType.GetMonthDetail).extend({
  month: YearMonthSchema,
});
export type GetMonthDetailQuery = z.infer<typeof GetMonthDetailQuerySchema>;

export const GetMonthlyTrendQuerySchema = querySchema(HouseholdQueryType.GetMonthlyTrend).extend({
  endMonth: YearMonthSchema,
  months: PeriodMonthsSchema,
});
export type GetMonthlyTrendQuery = z.infer<typeof GetMonthlyTrendQuerySchema>;

export const GetAssetOverviewQuerySchema = querySchema(HouseholdQueryType.GetAssetOverview).extend({
  endMonth: YearMonthSchema,
  months: PeriodMonthsSchema,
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

export const GetFirstRecordedMonthQuerySchema = querySchema(
  HouseholdQueryType.GetFirstRecordedMonth,
);
export type GetFirstRecordedMonthQuery = z.infer<typeof GetFirstRecordedMonthQuerySchema>;

/** 期間（両端の月を含む）の記録を書き出す */
export const GetRecordExportQuerySchema = querySchema(HouseholdQueryType.GetRecordExport)
  .extend({ fromMonth: YearMonthSchema, toMonth: YearMonthSchema })
  .refine((q) => q.fromMonth <= q.toMonth, "開始月が終了月より後になっています")
  .refine(
    (q) => monthsBetween(q.fromMonth, q.toMonth) <= MAX_PERIOD_MONTHS,
    `期間は${MAX_PERIOD_MONTHS}か月以内にしてください`,
  );
export type GetRecordExportQuery = z.infer<typeof GetRecordExportQuerySchema>;

export type HouseholdQuery =
  | GetMonthDetailQuery
  | GetMonthlyTrendQuery
  | GetAssetOverviewQuery
  | GetCategoriesQuery
  | GetMonthlyReviewQuery
  | ListMonthlyReviewsQuery
  | GetFirstRecordedMonthQuery
  | GetRecordExportQuery;
