---
id: 26
tags: [panda-css, styling]
title: Panda CSS の cx() は同じプロパティを上書きしない（ボタンの大きさ違いは専用スタイルを作る）
created_at: 2026-12-03T21:00:00+09:00
updated_at: 2026-12-03T23:30:00+09:00
related_to: [17]
---

# Panda CSS の cx() は同じプロパティを上書きしない

## 起きたこと

`cx(tonalButton, css({ minH: "36px", fontSize: "xs" }))` のように、既存のボタンスタイルに
小さめの値を重ねたが、画面では大きいまま（`fontSize: md`）だった。

## 原因

`cx()` はクラス名を並べるだけで、同じプロパティの atomic class を1つにまとめない。
どちらが効くかは「クラスを書いた順」ではなく、生成された CSS の中での並び順で決まるため、
上書きできるかどうかは運になる。

## 対応

- 大きさや形が違うボタンは、`primitives.tsx` に専用のスタイル（`chipButton` / `chipButtonTonal`）を作って使う
- どうしても1か所で合成したいときは、`css(a, b)` に**スタイルオブジェクト**（`css.raw()` の結果）を渡してマージする
- 状態セレクタ（`&[aria-pressed=true]` など）も同じ。`cx(chipButtonTonal, css({ "&[aria-pressed=true]": { bg: ... } }))`
  では既存の `aria-pressed` のスタイルに負けた。選択中かどうかで**クラス自体を切り替える**
  （`selected ? chipButtonSelected : chipButtonTonal`）
- 元のスタイルに無いプロパティを足すだけ（`flexShrink` や `w` など）なら `cx()` で問題ない
