import { GetRecordExportQuerySchema, HouseholdQueryType } from "@contracts/household-public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import { createFileRoute } from "@tanstack/react-router";

import { createRequestScope, Tokens } from "~/server/di/index.server";
import {
  buildRecordExportMarkdown,
  recordExportFileName,
} from "~/server/features/household/record-export-markdown";
import { getCloudflareEnv } from "~/server/platform/cloudflare.server";

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

/**
 * GET /api/export/records?from=2026-01&to=2026-12
 * 期間の記録を、AI に渡すための Markdown で返す。?download=1 ならファイルとして保存させる。
 */
export const Route = createFileRoute("/api/export/records")({
  server: {
    handlers: {
      GET: async ({ request, context }) => {
        const scope = createRequestScope(getCloudflareEnv(context));
        const identity = await scope
          .resolve(Tokens.contextProvider)()
          .match(
            (value) => value,
            (error) => error,
          );
        if ("status" in identity) return textResponse(identity.message, identity.status);

        const params = new URL(request.url).searchParams;
        const parsed = GetRecordExportQuerySchema.safeParse({
          queryType: HouseholdQueryType.GetRecordExport,
          fromMonth: params.get("from"),
          toMonth: params.get("to"),
        });
        if (!parsed.success) {
          return textResponse(parsed.error.issues[0]?.message ?? "期間が正しくありません", 400);
        }

        const result = await scope
          .resolve(Tokens.householdQueryBus)
          .execute(parsed.data, createProtectedContext(identity.userId));
        if (result.isErr()) return textResponse(result.error.message, 500);

        const { fromMonth, toMonth } = parsed.data;
        return new Response(buildRecordExportMarkdown(result.value), {
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            ...(params.get("download") === "1" && {
              "Content-Disposition": `attachment; filename="${recordExportFileName(fromMonth, toMonth)}"`,
            }),
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
