import { expect, test } from "@playwright/test";

// ローカル開発モード（認証バイパス）では local@example.com としてログインした状態になる
test("should show the home screen with the app title", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("miruka");
  await expect(page.getByRole("heading", { level: 1, name: "miruka" })).toBeVisible();
  await expect(page.getByText(/local@example\.com としてログインしています/)).toBeVisible();
});
