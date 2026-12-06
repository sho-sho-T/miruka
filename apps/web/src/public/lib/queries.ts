import type { HouseholdCommand } from "@contracts/household-public";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "~/public/components/ui/toast";
import {
  executeHouseholdCommand,
  getAssetOverview,
  getCategories,
  getFirstRecordedMonth,
  getMonthDetail,
  getMonthlyReview,
  getMonthlyTrend,
  listMonthlyReviews,
} from "~/server/features/household/household.functions";

export const householdKeys = {
  all: ["household"] as const,
  month: (month: string) => ["household", "month", month] as const,
  trend: (endMonth: string, months: number) => ["household", "trend", endMonth, months] as const,
  assets: (endMonth: string, months: number) => ["household", "assets", endMonth, months] as const,
  categories: () => ["household", "categories"] as const,
  review: (month: string) => ["household", "review", month] as const,
  reviews: () => ["household", "reviews"] as const,
  firstRecordedMonth: () => ["household", "first-recorded-month"] as const,
};

export const monthDetailQuery = (month: string) =>
  queryOptions({
    queryKey: householdKeys.month(month),
    queryFn: () => getMonthDetail({ data: { month } }),
  });

export const monthlyTrendQuery = (endMonth: string, months: number) =>
  queryOptions({
    queryKey: householdKeys.trend(endMonth, months),
    queryFn: () => getMonthlyTrend({ data: { endMonth, months } }),
  });

export const assetOverviewQuery = (endMonth: string, months: number) =>
  queryOptions({
    queryKey: householdKeys.assets(endMonth, months),
    queryFn: () => getAssetOverview({ data: { endMonth, months } }),
  });

export const firstRecordedMonthQuery = () =>
  queryOptions({
    queryKey: householdKeys.firstRecordedMonth(),
    queryFn: () => getFirstRecordedMonth(),
  });

export const categoriesQuery = () =>
  queryOptions({
    queryKey: householdKeys.categories(),
    queryFn: () => getCategories(),
  });

export const monthlyReviewQuery = (month: string) =>
  queryOptions({
    queryKey: householdKeys.review(month),
    queryFn: () => getMonthlyReview({ data: { month } }),
  });

export const monthlyReviewsQuery = () =>
  queryOptions({
    queryKey: householdKeys.reviews(),
    queryFn: () => listMonthlyReviews(),
  });

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "保存できませんでした。通信状態を確認して、もう一度お試しください";
}

/**
 * 家計データの登録・更新・削除。成功したら家計データをすべて読み直し、結果をトーストで伝える。
 */
export function useHouseholdCommand(successMessage = "保存しました") {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (command: HouseholdCommand) => executeHouseholdCommand({ data: command }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: householdKeys.all });
      toast({ message: successMessage, tone: "success" });
    },
    onError: (error) => {
      toast({ message: errorMessage(error), tone: "error" });
    },
  });
}
