---
id: 28
tags: [icon, pwa, sharp, assets]
title: アプリアイコンは apps/web/assets/app-icon.png を元に sharp で各サイズを書き出す
created_at: 2026-12-03T00:00:00+09:00
updated_at: 2026-12-03T00:00:00+09:00
related_to: [20]
---

# アプリアイコンの元画像と書き出し

- 元画像（透過 PNG）: `apps/web/assets/app-icon.png`。配信はしない。
- 配信するファイル（`apps/web/public/`）

| ファイル                        | 用途                         | 背景                                                  |
| ------------------------------- | ---------------------------- | ----------------------------------------------------- |
| `favicon.png` (48px)            | `<link rel="icon">`          | 透過                                                  |
| `apple-touch-icon.png` (180px)  | iOS ホーム画面               | `#f6f7f4`（iOS は透過部分を黒で塗るため不透明にする） |
| `icon-192.png` / `icon-512.png` | manifest `purpose: any`      | 透過                                                  |
| `icon-maskable-512.png`         | manifest `purpose: maskable` | `#f6f7f4`、余白14%（中心80%のセーフゾーンに収める）   |

元画像は約1MBあるので、`palette: true` で減色して書き出す（512px で約270KB → 約55KB。見た目の劣化はほぼなし）。

## 再生成

sharp はプロジェクトの依存に入れていないので、リポジトリ外の作業ディレクトリで `bun add sharp` して次を実行する。

```js
import sharp from "sharp";
const [src, out] = process.argv.slice(2);
const trimmed = await sharp(src).trim().toBuffer(); // 透過余白を除く
const square = async (size, pad, bg) => {
  const inner = Math.round(size * (1 - pad * 2));
  const img = await sharp(trimmed)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: img, gravity: "center" }])
    .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 });
};
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const paper = { r: 0xf6, g: 0xf7, b: 0xf4, alpha: 1 };
await (await square(48, 0.02, clear)).toFile(`${out}/favicon.png`);
await (await square(180, 0.1, paper)).toFile(`${out}/apple-touch-icon.png`);
await (await square(192, 0.04, clear)).toFile(`${out}/icon-192.png`);
await (await square(512, 0.04, clear)).toFile(`${out}/icon-512.png`);
await (await square(512, 0.14, paper)).toFile(`${out}/icon-maskable-512.png`);
```

`bun resize.mjs apps/web/assets/app-icon.png apps/web/public`

## 注意

- ファイル名を変えずに中身だけ差し替えると、ブラウザや PWA のキャッシュで古いアイコンが残りやすい。ホーム画面に追加済みの PWA は再追加が必要なことがある。
