import { HouseholdQueryType, isValidYearMonth } from "@contracts/household-public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import { createFileRoute } from "@tanstack/react-router";

import { createRequestScope, Tokens } from "~/server/di/index.server";
import {
  buildCategoryExpensesCsv,
  buildDailyExpensesCsv,
  CSV_KINDS,
  csvFileName,
  type CsvKind,
} from "~/server/features/household/csv";
import { getCloudflareEnv } from "~/server/platform/cloudflare.server";

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

/** GET /api/export/daily-expenses?month=2026-12 / GET /api/export/category-expenses?month=2026-12 */
export const Route = createFileRoute("/api/export/$kind")({
  server: {
    handlers: {
      GET: async ({ request, params, context }) => {
        const scope = createRequestScope(getCloudflareEnv(context));
        const identity = await scope
          .resolve(Tokens.contextProvider)()
          .match(
            (value) => value,
            (error) => error,
          );
        if ("status" in identity) return textResponse(identity.message, identity.status);

        const kind = params.kind as CsvKind;
        const month = new URL(request.url).searchParams.get("month");
        if (!CSV_KINDS.includes(kind)) return textResponse("Not Found", 404);
        if (!isValidYearMonth(month)) return textResponse("対象年月が正しくありません", 400);

        const detail = await scope
          .resolve(Tokens.householdQueryBus)
          .execute(
            { queryType: HouseholdQueryType.GetMonthDetail, month },
            createProtectedContext(identity.userId),
          );
        if (detail.isErr()) return textResponse(detail.error.message, 500);

        const body =
          kind === "daily-expenses"
            ? buildDailyExpensesCsv(detail.value)
            : buildCategoryExpensesCsv(detail.value);
        return new Response(body, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${csvFileName(kind, month)}"`,
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
