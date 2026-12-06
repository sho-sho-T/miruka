import { expect, test } from "@playwright/test";

import { categoryField, open, randomAmount, saveAndWait, yen } from "./helpers";

test("期間を選ぶと URL に残り、指定ではいつからいつまでかを選べる", async ({ page }) => {
  await open(page, "/trends");
  await expect(page.getByRole("heading", { level: 1, name: "推移" })).toBeVisible();
  await expect(page.getByTestId("trends-period")).toContainText("（12か月）");

  await page.getByRole("radio", { name: "6か月" }).click();
  await expect(page).toHaveURL(/range=6m/);
  await expect(page.getByTestId("trends-period")).toContainText("（6か月）");

  await page.getByRole("radio", { name: "期間を指定" }).click();
  await page.getByLabel("開始月").selectOption("2023-01");
  await page.getByLabel("終了月").selectOption("2023-03");
  await expect(page).toHaveURL(/range=custom&from=2023-01&to=2023-03/);
  await expect(page.getByTestId("trends-period")).toHaveText("2023年1月〜2023年3月（3か月）");
  await expect(page.getByRole("heading", { name: "この期間のまとめ" })).toBeVisible();
});

test("入金と支出の差は主役にせず、数字の見かたを開いて確かめられる", async ({ page }) => {
  await open(page, "/trends");
  const summary = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "この期間のまとめ" }) });
  await expect(summary.getByText("いつもの月の支出")).toBeVisible();
  await expect(summary.getByText("共通資産の増減（1か月あたり）")).toBeVisible();
  // 「収支」という指標やグラフは置かない（マイナスが赤字に見えるため）
  await expect(page.getByText("収支")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "入金と支出の推移" })).toBeVisible();

  const note = summary.getByTestId("premises-note");
  await note.getByText("数字の見かた").click();
  await expect(note).toContainText("個人の現金で払った共通の支出");
  await expect(note).toContainText("差がマイナスでも赤字とは限らず");
});

test("カテゴリを選んで、選んだ期間の支出の推移を見られる", async ({ page }) => {
  await open(page, "/expenses?month=2023-03&tab=category");
  const food = randomAmount();
  await categoryField(page, "食費").fill(String(food));
  await saveAndWait(page);

  await open(page, "/trends?range=custom&from=2023-01&to=2023-06");
  const card = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "カテゴリごとの推移" }) });
  await card.getByRole("button", { name: "食費", exact: true }).click();
  await expect(card.getByRole("button", { name: "食費", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(card.getByRole("img", { name: "食費の月別支出の棒グラフ" })).toBeVisible();
  await card.getByText("数字を表で見る").click();
  await expect(card.getByRole("row", { name: /2023年3月/ })).toContainText(yen(food));
});

test("AI 向けの記録は Markdown で、未入力と 0 円を区別し、口座名を出さない", async ({ page }) => {
  await open(page, "/expenses?month=2023-04");
  const amount = randomAmount();
  await page.getByLabel("4/1(土)の支出").fill(String(amount));
  await page.getByLabel("4/2(日)の支出").fill("0");
  // 前回の実行で入力済みなら変更が無く保存できないため、3日目は毎回消す
  await page.getByLabel("4/3(月)の支出").fill("");
  if (await page.getByRole("button", { name: "保存", exact: true }).isEnabled()) {
    await saveAndWait(page);
  }
  await open(page, "/report?month=2023-04");
  const memo = `ソファを買い替えた ${randomAmount()}`;
  await page.getByLabel("2023年4月のメモ").fill(memo);
  await page.getByRole("button", { name: "メモを保存" }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();

  const download = await page.request.get("/api/export/records?from=2023-04&to=2023-05&download=1");
  expect(download.status()).toBe(200);
  expect(download.headers()["content-type"]).toContain("text/markdown");
  expect(download.headers()["content-disposition"]).toContain("miruka_2023-04_2023-05.md");
  const body = await download.text();
  expect(body).toContain("# 共通家計の記録（2023年4月〜2023年5月）");
  expect(body).toContain(`| 2023-04-01 | 土 | ${amount.toLocaleString("ja-JP")} |`);
  expect(body).toContain("| 2023-04-02 | 日 | 0 |");
  expect(body).toContain("| 2023-04-03 | 月 | — |");
  expect(body).toContain(`> ${memo}`);
  expect(body).toContain("| 年月 | メイン口座 | 貯蓄口座 | 合計 |");
  expect(body).not.toContain("サンプル銀行");
  expect(body).not.toContain("たろう");

  const bad = await page.request.get("/api/export/records?from=2023-05&to=2023-04");
  expect(bad.status()).toBe(400);
});

test("ふりかえりから書き出しへ移り、渡す前に中身を確認できる", async ({ page }) => {
  await open(page, "/report?month=2023-04");
  await page.getByRole("link", { name: "期間をまとめて AI に相談する" }).click();
  await expect(page).toHaveURL(/\/trends#export$/);

  const card = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "AIに相談するための記録" }) });
  await expect(card.getByRole("link", { name: "ファイルを保存（.md）" })).toHaveAttribute(
    "href",
    /\/api\/export\/records\?from=\d{4}-\d{2}&to=\d{4}-\d{2}&download=1/,
  );
  await card.getByText("中身を確認する").click();
  await expect(card.getByTestId("record-export-preview")).toContainText(
    "## このデータの前提（分析の前に必ず読んでください）",
  );
  await expect(card.getByTestId("record-export-preview")).toContainText("赤字だと判断しない");

  const downloadPromise = page.waitForEvent("download");
  await card.getByRole("link", { name: "ファイルを保存（.md）" }).click();
  const file = await downloadPromise;
  expect(file.suggestedFilename()).toMatch(/^miruka_\d{4}-\d{2}_\d{4}-\d{2}\.md$/);
});
