---
id: 15
tags: [vitest, bun, node, zod, testing]
title: vitest は Node で実行する（Bun 上では zod が読み込めない）
created_at: 2026-10-24T00:00:00+09:00
updated_at: 2026-10-24T00:00:00+09:00
related_to: [22]
---

# vitest は Node で実行する

## 事象

devcontainer に Node が無い状態で `bun run test` / `bunx vitest` を実行すると、vitest が Bun 上で動き、
`zod` を import するモジュール（`@contracts/*` など）を読み込む際に次のエラーになる。

```
TypeError: undefined is not an object (evaluating '__vite_ssr_import_0__.z.object')
```

zod を使わないパッケージ（`@modules/shopping-write-model` など）のテストは Bun でも通る。

## 対処

Node を一時的に使って実行する（`mise.toml` は変更しない）。

```bash
cd packages/modules/shopping/infra/d1
mise x node@22 -- bun run test:integration
```

CI（GitHub Actions）は Node 入りの環境なので問題ない。
