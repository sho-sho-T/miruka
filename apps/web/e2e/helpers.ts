import { expect, type Page } from "@playwright/test";

/** ローカル開発モードで「誰として操作するか」を切り替える Cookie（src/server/auth/identity.server.ts と同じ名前） */
export const DEV_USER_COOKIE = "miruka-dev-email";

/** 実行ごとに違う金額にして、前回の実行結果と区別できるようにする */
export function randomAmount(min = 1000, max = 99_999) {
  return min + Math.floor(Math.random() * (max - min));
}

export function yen(value: number) {
  return `${value.toLocaleString("ja-JP")}円`;
}

export async function saveAndWait(page: Page) {
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "保存しました" })).toBeVisible();
}

/** 画面を開き、React のハイドレーションが終わるまで待つ（終わる前に入力すると取りこぼす） */
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

/** カテゴリの入力欄（ラベルに前月の金額も含まれるため前方一致で探す） */
export function categoryField(page: Page, name: string) {
  return page.getByRole("textbox", { name: new RegExp(`^${name} `) });
}
