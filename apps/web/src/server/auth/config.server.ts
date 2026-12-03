import Google from "@auth/core/providers/google";
import { D1Adapter } from "@auth/d1-adapter";
import { UserCommandType } from "@contracts/user-public";
import { logger } from "@lib/public-logger";
import { env } from "cloudflare:workers";
import type { StartAuthJSConfig } from "start-authjs";

import { config } from "~/config";

import { createRequestScope } from "../di/index.server";
import { Tokens } from "../di/tokens.server";
import { canSignIn } from "./allowlist";

export const authConfig: StartAuthJSConfig = {
  secret: config.isLocalDev ? "local-dev-dummy-secret" : config.authSecret,
  adapter: D1Adapter(env.DB),
  // ログイン状態を長く維持する（アクセスがあれば1日ごとに延長される）。
  // ホワイトリストからの削除はリクエストごとに判定するため、セッションが長くても問題ない
  session: { strategy: "database", maxAge: 180 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  providers: [Google({})],
  pages: { signIn: "/login", error: "/login" },
  theme: {
    colorScheme: "auto",
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (!account || account.provider !== "google" || !profile?.email) {
        logger.warn("[AUTH:signIn] denied (no google account or email)");
        return false;
      }
      if (!canSignIn(profile, config.allowedEmails)) {
        // 家計情報を扱うため、メールアドレスはログに残さない
        logger.warn("[AUTH:signIn] denied (not in allowlist or email not verified)");
        return false;
      }
      try {
        const scope = createRequestScope(env as Parameters<typeof createRequestScope>[0]);
        const email = profile.email.toLowerCase();
        const result = await scope.resolve(Tokens.userCommandBus).execute(
          {
            commandType: UserCommandType.EnsureUser,
            sub: account.providerAccountId,
            email,
            name: config.displayNames.get(email) ?? profile.name ?? undefined,
          },
          { kind: "public" },
        );
        if (result.isErr()) {
          logger.error("[AUTH:signIn] EnsureUser failed:", result.error.tag);
          return false;
        }
        return true;
      } catch (e) {
        logger.error("[AUTH:signIn] check threw:", e);
        return false;
      }
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      return url.startsWith(baseUrl) ? url : baseUrl;
    },
    async session({ session, user }) {
      // DB セッションでは user.id（Auth.js のユーザー ID）を session に載せ、sub の解決に使う
      if (session.user && user?.id) {
        session.user.id = user.id;
      }
      return session;
    },
  },
};
