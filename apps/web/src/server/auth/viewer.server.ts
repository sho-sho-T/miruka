import { createD1Database } from "@platform/db-d1";
import { env } from "cloudflare:workers";

import { config } from "~/config";

import { resolveIdentity } from "./identity.server";

export interface Viewer {
  readonly name: string;
  readonly email: string;
}

export type ViewerResult =
  | { readonly status: "ok"; readonly viewer: Viewer; readonly isLocalDev: boolean }
  | { readonly status: "unauthenticated" }
  | { readonly status: "forbidden" };

export async function getViewer(request: Request): Promise<ViewerResult> {
  const result = await resolveIdentity(request, createD1Database(env.DB));
  if (result.status !== "ok") return { status: result.status };
  const { email, name } = result.identity;
  return {
    status: "ok",
    viewer: { email, name: name ?? email },
    isLocalDev: config.isLocalDev,
  };
}
