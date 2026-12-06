---
id: 31
tags: [tanstack-router, search-params, url]
title: TanStack Router の search に数字だけの文字列を入れると、URL で引用符つきになる
created_at: 2026-12-06T14:30:00+09:00
updated_at: 2026-12-06T14:30:00+09:00
related_to: [24]
---

# TanStack Router の search に数字だけの文字列を入れると、URL で引用符つきになる

TanStack Router は search パラメータを JSON として読み書きする。そのため、次のようなことが起きる。

- 文字列 `"6"` を `navigate({ search: { range: "6" } })` で入れると、URL は `?range=%226%22`（`"6"`）になる
- 逆に URL の `?range=6` は数値 `6` として `validateSearch` に渡る。`typeof search.range === "string"` のような文字列の検証では外れてしまう

## 対策

選択肢の値を、数字だけにならない文字列にする。例: `"3m" | "6m" | "12m" | "year" | "all" | "custom"`。
こうすると URL は `?range=6m` になり、読み戻しても文字列のままになる。

- 実例: 推移ページの期間（`apps/web/src/public/lib/period.ts`）
- 数値として扱いたいなら、`Number(search.range)` で数値として検証する（以前の `validateRangeSearch` の方式）

e2e で `toHaveURL(/range=6/)` が `range=%226%22` に当たって気づいた。
