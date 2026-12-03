import type { ExecutionContext, ExportedHandler } from "@cloudflare/workers-types";
import { logger } from "@lib/public-logger";
import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

import { config } from "~/config";

import type { AppEnv, AppServerContext } from "./server/platform/cloudflare.server";
import { isSameOriginRequest, withSecurityHeaders } from "./server/security";

const requestHandler = createStartHandler<AppServerContext>(defaultStreamHandler);
const requestHandlerWithCloudflareContext = requestHandler as unknown as (
  request: Request,
  options: { context: AppServerContext },
) => Promise<Response>;

let startupLogged = false;

export default {
  async fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> {
    if (!startupLogged) {
      startupLogged = true;
      logger.info(`Auth bypass mode: ${config.isLocalDev ? "enabled" : "disabled"}`);
    }
    if (!isSameOriginRequest(request)) {
      return withSecurityHeaders(new Response("Forbidden", { status: 403 }), request.url);
    }
    const response = await requestHandlerWithCloudflareContext(request, {
      context: {
        cloudflare: {
          env,
          ctx,
        },
      },
    });
    return withSecurityHeaders(response, request.url);
  },
} as unknown as ExportedHandler<AppEnv>;
