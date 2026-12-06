import {
  GetAssetOverviewQuerySchema,
  GetMonthDetailQuerySchema,
  GetMonthlyReviewQuerySchema,
  GetMonthlyTrendQuerySchema,
  HouseholdCommandSchema,
  HouseholdQueryType,
} from "@contracts/household-public";
import { createServerFn } from "@tanstack/react-start";

import { Tokens } from "~/server/di/index.server";
import { commandHandler, parseInput, queryHandler } from "~/server/lib/handler.server";

const MonthDetailInput = GetMonthDetailQuerySchema.omit({ queryType: true });
const TrendInput = GetMonthlyTrendQuerySchema.omit({ queryType: true });
const AssetsInput = GetAssetOverviewQuerySchema.omit({ queryType: true });

export const getMonthDetail = createServerFn({ method: "GET" })
  .inputValidator(parseInput(MonthDetailInput))
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.householdQueryBus)
        .execute({ queryType: HouseholdQueryType.GetMonthDetail, ...data }, ctx),
    ),
  );

export const getMonthlyTrend = createServerFn({ method: "GET" })
  .inputValidator(parseInput(TrendInput))
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.householdQueryBus)
        .execute({ queryType: HouseholdQueryType.GetMonthlyTrend, ...data }, ctx),
    ),
  );

export const getAssetOverview = createServerFn({ method: "GET" })
  .inputValidator(parseInput(AssetsInput))
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.householdQueryBus)
        .execute({ queryType: HouseholdQueryType.GetAssetOverview, ...data }, ctx),
    ),
  );

const MonthlyReviewInput = GetMonthlyReviewQuerySchema.omit({ queryType: true });

export const getMonthlyReview = createServerFn({ method: "GET" })
  .inputValidator(parseInput(MonthlyReviewInput))
  .handler(
    queryHandler(({ data, ctx, container }) =>
      container
        .resolve(Tokens.householdQueryBus)
        .execute({ queryType: HouseholdQueryType.GetMonthlyReview, ...data }, ctx),
    ),
  );

export const listMonthlyReviews = createServerFn({ method: "GET" }).handler(
  queryHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.householdQueryBus)
      .execute({ queryType: HouseholdQueryType.ListMonthlyReviews }, ctx),
  ),
);

export const getFirstRecordedMonth = createServerFn({ method: "GET" }).handler(
  queryHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.householdQueryBus)
      .execute({ queryType: HouseholdQueryType.GetFirstRecordedMonth }, ctx),
  ),
);

export const getCategories = createServerFn({ method: "GET" }).handler(
  queryHandler(({ ctx, container }) =>
    container
      .resolve(Tokens.householdQueryBus)
      .execute({ queryType: HouseholdQueryType.GetCategories }, ctx),
  ),
);

/** 家計データの登録・更新・削除はすべてこの1つの server function で受け付ける */
export const executeHouseholdCommand = createServerFn({ method: "POST" })
  .inputValidator(parseInput(HouseholdCommandSchema))
  .handler(
    commandHandler(({ data, ctx, container }) =>
      container.resolve(Tokens.householdCommandBus).execute(data, ctx),
    ),
  );
