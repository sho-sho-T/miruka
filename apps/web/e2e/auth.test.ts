import { expect, test } from "@playwright/test";

import { DEV_USER_COOKIE, open } from "./helpers";

// ローカル開発モードでは Google ログインの代わりに Cookie のメールアドレスで利用者を決める。
// ホワイトリスト（ALLOWED_GOOGLE_EMAILS）の判定はリクエストごとに本番と同じ処理で行われる。

test("許可された利用者はホームを表示できる", async ({ page }) => {
  await open(page, "/");
  await expect(page).toHaveTitle("ホーム | miruka");
  await expect(page.getByRole("heading", { level: 1, name: "ホーム" })).toBeVisible();
  await expect(page.getByText("いまの共通資産合計")).toBeVisible();
});

test.describe("ホワイトリストに無い利用者", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([
      { name: DEV_USER_COOKIE, value: "stranger@example.com", url: baseURL! },
    ]);
  });

  test("画面にアクセスするとログイン画面で拒否される", async ({ page }) => {
    await open(page, "/expenses?month=2024-02");
    await expect(page).toHaveURL(/\/login\?error=AccessDenied/);
    await expect(page.getByText(/このアカウントは利用できません/)).toBeVisible();
    await expect(page.getByText("いまの共通資産合計")).toHaveCount(0);
  });

  test("CSV 出力は 403 になる", async ({ page }) => {
    const response = await page.request.get("/api/export/daily-expenses?month=2024-02");
    expect(response.status()).toBe(403);
    expect(await response.text()).not.toContain("日付");
  });

  test("AI 向けの記録の書き出しも 403 になる", async ({ page }) => {
    const response = await page.request.get("/api/export/records?from=2024-01&to=2024-02");
    expect(response.status()).toBe(403);
    expect(await response.text()).not.toContain("共通家計の記録");
  });
});

test("未登録のメールアドレスも CSV は 403", async ({ request, baseURL }) => {
  const response = await request.get(`${baseURL}/api/export/category-expenses?month=2024-02`, {
    headers: { cookie: `${DEV_USER_COOKIE}=nobody@example.com` },
  });
  expect([401, 403]).toContain(response.status());
});

test("別オリジンからの POST は拒否される", async ({ request, baseURL }) => {
  const response = await request.post(`${baseURL}/_serverFn/anything`, {
    headers: { origin: "https://evil.example.com", "content-type": "application/json" },
    data: "{}",
  });
  expect(response.status()).toBe(403);
});

test("レスポンスにキャッシュ禁止とセキュリティヘッダが付く", async ({ page }) => {
  const response = await page.goto("/");
  const headers = response!.headers();
  expect(headers["cache-control"]).toContain("no-store");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
});

test("パートナーとして操作すると、相手の表示名で更新者が記録される", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: DEV_USER_COOKIE, value: "partner@example.com", url: baseURL! },
  ]);
  await open(page, "/income?month=2024-07");
  const amount = 200_000 + Math.floor(Math.random() * 100_000);
  await page.getByLabel("共通口座への入金合計").fill(String(amount));
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();
  await expect(page.getByText(/最終更新.*（はなこ（ローカル））/)).toBeVisible();
});
