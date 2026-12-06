---
id: 24
tags: [tanstack-router, search-params, validation]
title: TanStack Router の validateSearch は「元の search に重ねる」ので、無効な値はキーごと undefined で返す
created_at: 2026-12-03T00:00:00+09:00
updated_at: 2026-12-03T00:00:00+09:00
related_to: [19, 31]
---

# validateSearch の戻り値は元の search にマージされる

`validateSearch` が `{}` を返しても、URL の元の値（未検証）が `Route.useSearch()` にそのまま残る。
（内部で `{ ...rawSearch, ...validated }` のように重ねているため）

```ts
// NG: ?month=2999-01 のとき {} を返すと、useSearch().month は "2999-01" のまま
if (isValid(month)) return { month };
return {};

// OK: キーを残して undefined で上書きする
return { month: undefined };
```

miruka では未来の月を拒否するはずが素通りしていた（e2e で発覚）。
検証関数のユニットテストでは `Object.hasOwn(result, "month")` を確かめている（`apps/web/src/public/lib/month.test.ts`）。
