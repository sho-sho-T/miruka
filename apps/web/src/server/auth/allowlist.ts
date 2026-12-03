/**
 * ホワイトリストと表示名の設定を読む純粋関数。
 *
 * ALLOWED_GOOGLE_EMAILS="a@gmail.com,b@gmail.com"
 * USER_DISPLAY_NAMES="a@gmail.com:たろう,b@gmail.com:はなこ"
 */

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseAllowedEmails(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? "")
      .split(/[,\s]+/)
      .map(normalizeEmail)
      .filter((email) => email.includes("@")),
  );
}

export function parseDisplayNames(raw: string | undefined): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const entry of (raw ?? "").split(",")) {
    const index = entry.indexOf(":");
    if (index < 0) continue;
    const email = normalizeEmail(entry.slice(0, index));
    const name = entry.slice(index + 1).trim();
    if (email.includes("@") && name) names.set(email, name);
  }
  return names;
}

/** 許可リストが空のときは誰も許可しない（設定漏れで全員に開放しない） */
export function isAllowedEmail(
  email: string | null | undefined,
  allowed: ReadonlySet<string>,
): boolean {
  if (!email) return false;
  return allowed.has(normalizeEmail(email));
}

/**
 * Google のプロフィールでログインを許可するか。
 * メールアドレスが Google で確認済みで、かつホワイトリストに含まれること。
 */
export function canSignIn(
  profile: { email?: string | null; email_verified?: boolean | null } | undefined,
  allowed: ReadonlySet<string>,
): boolean {
  return profile?.email_verified === true && isAllowedEmail(profile.email, allowed);
}
