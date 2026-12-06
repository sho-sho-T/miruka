import { expect, test } from "@playwright/test";

import { open } from "./helpers";

test.use({ viewport: { width: 375, height: 740 } });

test("スマートフォン幅ではボトムナビゲーションで移動でき、横スクロールが出ない", async ({
  page,
}) => {
  for (const path of ["/", "/expenses", "/income", "/assets", "/report", "/trends", "/settings"]) {
    await open(page, path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await open(page, "/");
  const nav = page.getByRole("navigation", { name: "メインメニュー" }).last();
  await nav.getByRole("link", { name: /支出/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "支出" })).toBeVisible();
});

test("スマートフォン幅では、上部バーのアイコンから推移ページを開ける", async ({ page }) => {
  await open(page, "/income");
  await page.getByRole("banner").getByRole("link", { name: "推移" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "推移" })).toBeVisible();
  // 下のメニューは5つのまま
  const nav = page.getByRole("navigation", { name: "メインメニュー" }).last();
  await expect(nav.getByRole("link")).toHaveCount(5);
});
