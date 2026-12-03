/**
 * すべての動的レスポンスに付けるヘッダと、クロスサイトからの書き込みの拒否。
 * 静的アセット（/assets/*）は Cloudflare が Worker を通さずに返すため対象外。
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * 状態を変えるリクエスト（POST など）が同じオリジンから来たか。
 * ブラウザは POST に Origin を付けるので、それが自分のホストと一致することを確かめる（CSRF 対策）。
 */
export function isSameOriginRequest(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return true;
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === url.host;
    } catch {
      return false;
    }
  }
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin" || site === "none";
}

export function withSecurityHeaders(response: Response, requestUrl?: string): Response {
  const secured = new Response(response.body, response);
  const headers = secured.headers;
  // 家計データを含むため、共有キャッシュ・ブラウザキャッシュに残さない
  if (!headers.has("Cache-Control") || !headers.get("Cache-Control")?.includes("immutable")) {
    headers.set("Cache-Control", "private, no-store");
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "same-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (requestUrl?.startsWith("https:")) {
    headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  return secured;
}
