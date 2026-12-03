import Google from "@auth/core/providers/google";
import { D1Adapter } from "@auth/d1-adapter";
import { UserCommandType } from "@contracts/user-public";
import { logger } from "@lib/public-logger";
import { env } from "cloudflare:workers";
import type { StartAuthJSConfig } from "start-authjs";

import { config } from "~/config";

import { createRequestScope } from "../di/index.server";
import { Tokens } from "../di/tokens.server";

export const authConfig: StartAuthJSConfig = {
  secret: config.isLocalDev ? "local-dev-dummy-secret" : config.authSecret,
  adapter: D1Adapter(env.DB),
  // ログイン状態を長く維持する（アクセスがあれば1日ごとに延長される）
  session: { strategy: "database", maxAge: 180 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  providers: [Google({})],
  theme: {
    colorScheme: "auto",
  },
  callbacks: {
    async signIn({ account, profile }) {
      logger.debug("[AUTH:signIn] called", { provider: account?.provider, email: profile?.email });
      if (!account || !profile?.email) {
        logger.warn("[AUTH:signIn] denied (no account or email)");
        return false;
      }
      try {
        const scope = createRequestScope(env as Parameters<typeof createRequestScope>[0]);
        const result = await scope.resolve(Tokens.userCommandBus).execute(
          {
            commandType: UserCommandType.EnsureUser,
            sub: account.providerAccountId,
            email: profile.email,
          },
          { kind: "public" },
        );
        if (result.isErr()) {
          logger.error("[AUTH:signIn] EnsureUser failed:", result.error);
          return false;
        }
        return true;
      } catch (e) {
        logger.error("[AUTH:signIn] check threw:", e);
        return false;
      }
    },
    async redirect({ url, baseUrl }) {
      logger.debug("[AUTH:redirect]", { url, baseUrl });
      return url.startsWith(baseUrl) ? url : baseUrl;
    },
    async session({ session }) {
      logger.debug("[AUTH:session]", {
        userId: session?.user?.id,
        email: session?.user?.email,
        expires: session?.expires,
      });
      return session;
    },
  },
};
