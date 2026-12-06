import { expect, test } from "@playwright/test";

import { open, randomAmount, saveAndWait, yen } from "./helpers";

test("2口座の月末残高を記録すると、月末の共通資産合計が表示される", async ({ page }) => {
  await open(page, "/assets?month=2024-01");
  await page.getByLabel("記録日").fill("2024-01-31");
  const main = randomAmount(100_000, 999_999);
  const savings = randomAmount(1_000_000, 9_999_999);
  await page.getByRole("textbox", { name: /^サンプル銀行・代表口座/ }).fill(String(main));
  await page.getByRole("textbox", { name: /^サンプル銀行・貯蓄用/ }).fill(String(savings));
  await saveAndWait(page);

  // 月末残高の表は推移ページにある
  await page.getByRole("link", { name: "資産の推移と月末残高を見る" }).click();
  await expect(page).toHaveURL(/\/trends#assets$/);
  await open(page, "/trends?range=custom&from=2024-01&to=2024-01");
  const table = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "月末残高" }) });
  await expect(table.getByRole("row", { name: /2024\/01/ })).toContainText(yen(main + savings));
});
