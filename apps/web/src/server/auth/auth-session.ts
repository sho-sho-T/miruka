import { logger } from "@lib/public-logger";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { getSession } from "start-authjs";

import { config } from "~/config";

import { authConfig } from "./config.server";
import { resolveSessionEmail } from "./session.server";

export const fetchSession = createServerFn({ method: "GET" }).handler(async () => {
  const request = getRequest();
  if (config.isLocalDev) {
    const email = await resolveSessionEmail(request);
    logger.debug("[AUTH:fetchSession] local dev mode, returning mock session for", email);
    return {
      user: { id: email, name: email, email, image: null },
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }
  logger.debug("[AUTH:fetchSession] fetching session for", request.url);
  try {
    const session = await getSession(request, authConfig);
    logger.debug("[AUTH:fetchSession] result:", {
      hasUser: !!session?.user,
      email: session?.user?.email,
    });
    return session;
  } catch (e) {
    logger.error("[AUTH:fetchSession] getSession threw:", e);
    return null;
  }
});
