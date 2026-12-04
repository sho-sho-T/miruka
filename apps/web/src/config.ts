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
  /** AI 家計レビュー用。キーはサーバーの中だけで使い、画面には渡さない */
  get geminiApiKey() {
    return env.GEMINI_API_KEY?.trim() || null;
  },
  get geminiModel() {
    return env.GEMINI_MODEL?.trim() || undefined;
  },
  get displayNames() {
    return parseDisplayNames(env.USER_DISPLAY_NAMES);
  },
};
