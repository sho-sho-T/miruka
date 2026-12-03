import { env } from "cloudflare:workers";

import { parseAllowedEmails, parseDisplayNames } from "./server/auth/allowlist";

export const config = {
  get appEnv() {
    return env.APP_ENV;
  },
  get hasAuthConfig() {
    return !!env.AUTH_GOOGLE_ID && !!env.AUTH_GOOGLE_SECRET;
  },
  get isLocalDev() {
    return env.APP_ENV === "local" && !this.hasAuthConfig;
  },
  get authSecret() {
    return env.AUTH_SECRET;
  },
  /** リクエストのたびに読む（ホワイトリストの変更を既存のセッションにも反映するため） */
  get allowedEmails() {
    return parseAllowedEmails(env.ALLOWED_GOOGLE_EMAILS);
  },
  get displayNames() {
    return parseDisplayNames(env.USER_DISPLAY_NAMES);
  },
};
