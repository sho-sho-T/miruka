import { expect, test } from "@playwright/test";

import { open, randomAmount, saveAndWait } from "./helpers";

test("月次メモを保存すると、改行を保ったままレポートに載る", async ({ page }) => {
  await open(page, "/report?month=2024-05");
  const memo = `ダイニングテーブルを購入した！ ${randomAmount()}\n結婚式の前撮り費用を支払った`;
  await page.getByLabel("2024年5月のメモ").fill(memo);
  await page.getByRole("button", { name: "メモを保存" }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();
  await expect(page.getByTestId("report-memo")).toHaveText(memo);

  await open(page, "/?month=2024-05");
  await expect(page.getByTestId("home-memo")).toHaveText(memo);
});

test("印刷時は操作部品を隠し、レポートだけを出す", async ({ page }) => {
  await open(page, "/report?month=2024-05");
  await expect(page.getByRole("button", { name: /印刷/ })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("report-sheet")).toBeVisible();
  await expect(page.getByRole("button", { name: /印刷/ })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "メインメニュー" }).first()).toBeHidden();
  await expect(page.getByLabel("2024年5月のメモ")).toBeHidden();
});

test("日別支出の CSV は BOM 付きで、未入力は空欄・0円は 0 になる", async ({ page }) => {
  await open(page, "/expenses?month=2024-06");
  const amount = randomAmount();
  await page.getByLabel("6/1(土)の支出").fill(String(amount));
  await page.getByLabel("6/2(日)の支出").fill("0");
  // 前回の実行で入力済みなら変更が無く保存できないため、3日目は毎回消す
  await page.getByLabel("6/3(月)の支出").fill("");
  if (await page.getByRole("button", { name: "保存", exact: true }).isEnabled()) {
    await saveAndWait(page);
  }

  const response = await page.request.get("/api/export/daily-expenses?month=2024-06");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect(response.headers()["content-disposition"]).toContain("miruka_daily-expenses_2024-06.csv");
  const body = await response.body();
  expect([...body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const lines = body.subarray(3).toString("utf8").split("\r\n");
  expect(lines).toContain(`2024-06-01,${amount}`);
  expect(lines).toContain("2024-06-02,0");
  expect(lines).toContain("2024-06-03,");
});

test("未来の月を URL で指定しても今月扱いになる", async ({ page }) => {
  await open(page, "/report?month=2999-01");
  await expect(page.getByTestId("report-sheet")).toBeVisible();
  await expect(page.getByTestId("report-sheet")).not.toContainText("2999年");
});
