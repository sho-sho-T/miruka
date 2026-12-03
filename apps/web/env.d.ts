declare module "cloudflare:workers" {
  const env: {
    APP_ENV?: string;
    AUTH_SECRET?: string;
    AUTH_GOOGLE_ID?: string;
    AUTH_GOOGLE_SECRET?: string;
    /** ログインを許可する Google アカウントのメールアドレス（カンマ区切り） */
    ALLOWED_GOOGLE_EMAILS?: string;
    /** 表示名（"メール:表示名" のカンマ区切り） */
    USER_DISPLAY_NAMES?: string;
    DB: import("@cloudflare/workers-types").D1Database;
  };
}
