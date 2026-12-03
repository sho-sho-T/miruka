import { getRequest } from "@tanstack/react-start/server";
import { getSession } from "start-authjs";

import { config } from "~/config";

import { authConfig } from "./config.server";

/** ローカル開発で「誰として操作するか」を切り替える Cookie（isLocalDev のときのみ有効） */
export const DEV_USER_COOKIE = "miruka-dev-email";
export const DEFAULT_DEV_EMAIL = "local@example.com";

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** リクエストのログインユーザーのメールアドレス（小文字）。未ログインなら undefined */
export async function resolveSessionEmail(request: Request): Promise<string | undefined> {
  if (config.isLocalDev) {
    return (readCookie(request, DEV_USER_COOKIE) ?? DEFAULT_DEV_EMAIL).toLowerCase();
  }
  const session = await getSession(request, authConfig);
  return session?.user?.email?.toLowerCase() ?? undefined;
}

export async function getSessionEmail(): Promise<string> {
  const email = await resolveSessionEmail(getRequest());
  if (!email) {
    throw new Error("Unauthorized");
  }
  return email;
}
