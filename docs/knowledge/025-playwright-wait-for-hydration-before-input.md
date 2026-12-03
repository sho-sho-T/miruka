---
id: 25
tags: [playwright, e2e, ssr, hydration, tanstack-start]
title: SSR 画面の e2e はハイドレーション完了を待ってから入力する（html[data-hydrated]）
created_at: 2026-12-03T00:00:00+09:00
updated_at: 2026-12-03T00:00:00+09:00
related_to: [18, 21]
---

# ハイドレーション前の入力は React に拾われない

`vite dev` の SSR では HTML が先に表示され、React のハイドレーションは数秒遅れる。
Playwright はその間に `fill()` / `press()` できてしまい、入力が React の state に反映されない
（保存ボタンが disabled のまま・Enter で次の欄へ移動しない など、テストが不安定になる）。

## 対処

ルートコンポーネントでハイドレーション完了の目印を付け、テストは開いた直後にそれを待つ。

```tsx
// apps/web/src/routes/__root.tsx
useEffect(() => {
  document.documentElement.dataset.hydrated = "true";
}, []);
```

```ts
// apps/web/e2e/helpers.ts
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}
```

`page.reload()` の後も同じ待ち合わせが必要。

## 関連: SSR 直後のグラフ幅

ResizeObserver で幅を測るグラフは、SSR では仮の幅（600px）で描かれ、スマートフォンでは測定までの間だけ横スクロールが出る。
SVG に `viewBox` と `max-width: 100%; height: auto` を付けて、測定前は縮小表示にしている。
