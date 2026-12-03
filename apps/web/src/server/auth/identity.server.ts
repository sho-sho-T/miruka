import { D1UserRepository } from "@modules/user-infra-d1";
import { authAccountsTable, type AppDatabase } from "@platform/db-d1";
import { and, eq } from "drizzle-orm";
import { getSession } from "start-authjs";

import { config } from "~/config";

import { isAllowedEmail } from "./allowlist";
import { authConfig } from "./config.server";

/** ローカル開発で「誰として操作するか」を切り替える Cookie（isLocalDev のときのみ有効） */
export const DEV_USER_COOKIE = "miruka-dev-email";
export const DEFAULT_DEV_EMAIL = "local@example.com";

export interface Identity {
  readonly userId: string;
  readonly email: string;
  readonly name: string | null;
}

export type IdentityResult =
  | { readonly status: "ok"; readonly identity: Identity }
  | { readonly status: "unauthenticated" }
  | { readonly status: "forbidden" };

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/**
 * リクエストのログインユーザーを解決し、アクセスを許可するか判定する。
 *
 * 1. Auth.js のセッション（DB セッション）からログイン中のユーザーを得る
 * 2. Google の不変の識別子 sub（accounts.providerAccountId）でアプリのユーザーを引く
 * 3. そのユーザーのメールアドレスが「現在の」ホワイトリストに含まれるか確認する
 *    （ホワイトリストから外すと、既存のセッションでも次のリクエストから拒否される）
 */
export async function resolveIdentity(request: Request, db: AppDatabase): Promise<IdentityResult> {
  const users = new D1UserRepository(db);

  if (config.isLocalDev) {
    const email = (readCookie(request, DEV_USER_COOKIE) ?? DEFAULT_DEV_EMAIL).toLowerCase();
    const user = await users.findByEmail(email);
    if (!user) return { status: "unauthenticated" };
    if (!isAllowedEmail(user.email, config.allowedEmails)) return { status: "forbidden" };
    return { status: "ok", identity: { userId: user.id, email: user.email, name: user.name } };
  }

  const session = await getSession(request, authConfig);
  const authUserId = session?.user?.id;
  if (!authUserId) return { status: "unauthenticated" };

  const [account] = await db
    .select({ sub: authAccountsTable.providerAccountId })
    .from(authAccountsTable)
    .where(and(eq(authAccountsTable.userId, authUserId), eq(authAccountsTable.provider, "google")))
    .limit(1);
  if (!account) return { status: "unauthenticated" };

  const user = await users.findBySub(account.sub);
  if (!user) return { status: "unauthenticated" };
  if (!isAllowedEmail(user.email, config.allowedEmails)) return { status: "forbidden" };
  return { status: "ok", identity: { userId: user.id, email: user.email, name: user.name } };
}

export class AuthError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "ログインが必要です" : "このアカウントには利用権限がありません");
    this.name = "AuthError";
  }
}
