import { expect, test } from "@playwright/test";

import { categoryField, open, randomAmount, saveAndWait, yen } from "./helpers";

test("日別支出を月単位で一括入力し、未入力と0円を区別して保存できる", async ({ page }) => {
  await open(page, "/expenses?month=2024-02");
  await expect(page.getByRole("heading", { level: 1, name: "支出" })).toBeVisible();
  // うるう年の2月は29日まで
  await expect(page.getByLabel("2/29(木)の支出")).toBeVisible();

  const first = randomAmount();
  const second = randomAmount();
  await page.getByLabel("2/1(木)の支出").fill(String(first));
  // Enter で次の日に移動できる
  await page.getByLabel("2/1(木)の支出").press("Enter");
  await expect(page.getByLabel("2/2(金)の支出")).toBeFocused();
  await page.keyboard.type(`${second}`);
  await page.getByLabel("2/3(土)の支出").fill("0");
  await saveAndWait(page);

  await page.reload();
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(page.getByLabel("2/1(木)の支出")).toHaveValue(first.toLocaleString("ja-JP"));
  await expect(page.getByLabel("2/2(金)の支出")).toHaveValue(second.toLocaleString("ja-JP"));
  await expect(page.getByLabel("2/3(土)の支出")).toHaveValue("0");
  await expect(page.getByLabel("2/4(日)の支出")).toHaveValue("");
  await expect(page.getByText(yen(first + second)).first()).toBeVisible();
  await expect(page.getByText("入力済み 3/29日").first()).toBeVisible();
});

test("マイナスや小数は保存できない", async ({ page }) => {
  await open(page, "/expenses?month=2024-02");
  const field = page.getByLabel("2/10(土)の支出");
  await field.fill("-500");
  await field.blur();
  await expect(page.getByText("入力内容を確認してください")).toBeVisible();
  await expect(page.getByRole("button", { name: "保存", exact: true })).toBeDisabled();
});

test("カテゴリ別支出を一括入力し、空欄を0円にして保存できる", async ({ page }) => {
  await open(page, "/expenses?month=2024-03&tab=category");
  const food = randomAmount();
  await categoryField(page, "食費").fill(String(food));
  // 前回の実行で全カテゴリ入力済みでも「空欄を0円にする」を試せるように、1つ空欄にする
  await categoryField(page, "住居費").fill("");
  await page.getByRole("button", { name: "空欄を0円にする" }).click();
  await expect(categoryField(page, "住居費")).toHaveValue("0");
  await saveAndWait(page);

  await page.reload();
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  await expect(categoryField(page, "食費")).toHaveValue(food.toLocaleString("ja-JP"));
  await expect(page.getByText(/入力済み 15\/15カテゴリ/)).toBeVisible();
});
