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

test("カテゴリを選んで、月ごとの支出の推移を見られる", async ({ page }) => {
  await open(page, "/expenses?month=2024-05&tab=category");
  const food = randomAmount();
  await categoryField(page, "食費").fill(String(food));
  await saveAndWait(page);

  const card = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "カテゴリごとの推移" }) });
  await card.getByRole("button", { name: "食費", exact: true }).click();
  await expect(card.getByRole("button", { name: "食費", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(card.getByRole("img", { name: "食費の月別支出の棒グラフ" })).toBeVisible();

  await card.getByRole("radio", { name: "6か月" }).click();
  await expect(page).toHaveURL(/range=6/);
  await card.getByText("数字を表で見る").click();
  const row = card.getByRole("row", { name: /2024年5月/ });
  await expect(row).toContainText(yen(food));
});

test("ホームからきょうの支出を記録でき、空欄に戻すときはアプリ内の確認が出る", async ({ page }) => {
  await open(page, "/");
  // 前回の実行で記録済みなら「直す」から入力欄を開く
  const fix = page.getByRole("button", { name: "直す" });
  if (await fix.isVisible()) await fix.click();
  const amount = randomAmount();
  const field = page.getByLabel(/^きょう .*の支出$/);
  await field.fill(String(amount));
  // 最後の欄で Enter を押すと、そのまま保存される
  await field.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();
  await expect(page.getByText("きょうの分は記録済み")).toBeVisible();
  await expect(page.getByText(yen(amount)).first()).toBeVisible();

  // 金額を消して保存しようとすると確認ダイアログが出て、やめると記録は残る
  await page.getByRole("button", { name: "直す" }).click();
  await page.getByLabel(/^きょう .*の支出$/).fill("");
  await page.getByRole("button", { name: "記録する" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("未入力に戻しますか");
  // 取り消せない操作なので、初期フォーカスは「やめる」側
  await expect(dialog.getByRole("button", { name: "やめる" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "やめる" }).click();
  await expect(page.getByText(yen(amount)).first()).toBeVisible();
});

test("保存していない入力があるまま移動しようとすると、確認してから移動できる", async ({ page }) => {
  await open(page, "/expenses?month=2024-04");
  await page.getByLabel("4/10(水)の支出").fill("1234");
  await page
    .getByRole("navigation", { name: "メインメニュー" })
    .first()
    .getByRole("link", { name: "収入" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("保存していない入力があります");
  await dialog.getByRole("button", { name: "入力に戻る" }).click();
  await expect(page.getByLabel("4/10(水)の支出")).toHaveValue("1,234");

  await page
    .getByRole("navigation", { name: "メインメニュー" })
    .first()
    .getByRole("link", { name: "収入" })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "保存せずに移動" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "収入" })).toBeVisible();
});
