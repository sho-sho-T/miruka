---
id: 19
tags: [tanstack-router, tanstack-start, head, pwa]
title: TanStack の HeadContent は同じ name の meta を1つにまとめてしまう
created_at: 2026-10-24T02:00:00+09:00
updated_at: 2026-10-24T02:00:00+09:00
related_to: [24]
---

# HeadContent と同名 meta

ルートの `head().meta` に同じ `name` の meta を複数書くと、`HeadContent` が重複とみなして最後の1つだけを出力する。
`media` 属性が違っても区別されない。

```ts
// ✗ ダーク用だけが残る
meta: [
  { name: "theme-color", content: "#f6f7f4", media: "(prefers-color-scheme: light)" },
  { name: "theme-color", content: "#0e1210", media: "(prefers-color-scheme: dark)" },
],
```

ライト/ダークで `theme-color` を出し分けるときは、`shellComponent` の `<head>` に直接書く。

```tsx
<head>
  <HeadContent />
  <meta name="theme-color" content="#f6f7f4" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0e1210" media="(prefers-color-scheme: dark)" />
</head>
```
