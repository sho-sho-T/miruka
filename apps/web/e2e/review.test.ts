import { expect, test } from "@playwright/test";

import { open, randomAmount, yen } from "./helpers";

// e2e では GEMINI_API_KEY を設定しないため、サンプル（AI を呼ばない）でレビューを作る
test.describe.configure({ mode: "serial" });

const MONTH = "2024-03";

test("支出の記録が無い月は、AIレビューを作れない", async ({ page }) => {
  await open(page, "/report?month=2023-01");
  await expect(page.getByRole("button", { name: "AIレビューを作る" })).toBeDisabled();
  await expect(page.getByText("支出がまだ記録されていません")).toBeVisible();
});

test("AIレビューを作ると保存され、記録が変わるまで作り直せない", async ({ page }) => {
  const amount = randomAmount();
  await open(page, `/expenses?month=${MONTH}`);
  await page.getByLabel("3/1(金)の支出").fill(String(amount));
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();

  await open(page, `/report?month=${MONTH}`);
  const create = page.getByRole("button", { name: "AIレビューを作る" });
  const recreate = page.getByRole("button", { name: "いまの記録で作り直す" });
  // 前回の実行のレビューが残っている場合は、記録が変わったので作り直す
  if (await recreate.isVisible()) {
    await recreate.click();
    await page.getByRole("button", { name: "作り直す", exact: true }).click();
  } else {
    await expect(page.getByText("そろえてから作ると、より確かなレビューになります")).toBeVisible();
    await create.click();
  }
  await expect(
    page.getByRole("status").filter({ hasText: "AIレビューができました" }),
  ).toBeVisible();
  await expect(page.getByTestId("review-headline")).toHaveText("2024年3月のふりかえり（サンプル）");
  await expect(page.getByTestId("review-body")).toContainText(yen(amount));
  // 見出しの下に、元にした数字からアプリが描いた帯が出る
  await expect(page.getByTestId("review-glance")).toContainText(yen(amount));

  // 記録が変わっていない間は、作るボタンを出さない
  await expect(create).toHaveCount(0);
  await expect(recreate).toHaveCount(0);

  // 読み込み直しても残っていて、過去のレビューの一覧とホームから開ける
  await open(page, `/report?month=${MONTH}`);
  await expect(page.getByTestId("review-headline")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /2024年3月.*ふりかえり（サンプル）/ }).first(),
  ).toBeVisible();
  await open(page, `/?month=${MONTH}`);
  await page.getByTestId("review-teaser").click();
  await expect(page.getByTestId("review-headline")).toBeVisible();
});

test("メモを書き換えると、レビューを作り直せるようになる", async ({ page }) => {
  await open(page, `/report?month=${MONTH}`);
  await page.getByLabel("2024年3月のメモ").fill(`冷蔵庫を買い替えた ${randomAmount()}`);
  await page.getByRole("button", { name: "メモを保存" }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();
  await expect(page.getByText("作ったあとに、記録やメモが変わりました")).toBeVisible();
  await expect(page.getByRole("button", { name: "いまの記録で作り直す" })).toBeEnabled();
});

test("印刷する内容を選べる（両方 / レポートだけ / AIレビューだけ）", async ({ page }) => {
  await open(page, `/report?month=${MONTH}`);
  await expect(page.getByTestId("review-headline")).toBeVisible();
  // 画面では印刷用のレビューは出さない
  await expect(page.getByTestId("review-sheet")).toBeHidden();

  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("report-sheet")).toBeVisible();
  await expect(page.getByTestId("review-sheet")).toBeVisible();
  await expect(page.getByTestId("review-body")).toBeHidden();

  await page.emulateMedia({ media: "screen" });
  await page.getByRole("radio", { name: "AIレビューだけ" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("report-sheet")).toBeHidden();
  await expect(page.getByTestId("review-sheet")).toBeVisible();

  await page.emulateMedia({ media: "screen" });
  await page.getByRole("radio", { name: "レポートだけ" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("report-sheet")).toBeVisible();
  await expect(page.getByTestId("review-sheet")).toHaveCount(0);
});
