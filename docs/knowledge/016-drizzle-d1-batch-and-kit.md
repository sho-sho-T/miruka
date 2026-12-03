---
id: 16
tags: [drizzle, d1, drizzle-kit, migration]
title: drizzle の D1 batch は生 SQL 不可 / drizzle-kit の注意点
created_at: 2026-10-24T00:00:00+09:00
updated_at: 2026-10-24T00:00:00+09:00
related_to: [1, 23]
---

# drizzle (D1) の注意点

## `db.batch()` に `db.run(sql...)` は渡せない

`db.batch([...])` に `db.run(sql\`...\`)`（生 SQL）を含めると
`TypeError: Cannot read properties of undefined (reading 'bind')` になる（`preparedQuery.stmt` が無い）。

クエリビルダーで書く。`INSERT ... SELECT` は `db.insert(t).select(db.select({...}).from(...).where(...))`、
競合時は `.onConflictDoNothing()`、サブクエリ条件は `inArray(col, subquery)` / `exists(subquery)` を使う。
`select` のキー名は挿入先のカラム名と一致させる。定数は ``sql<string>`${value}`.as("column_name")``。

`batch` は D1 では1トランザクションで実行されるため、「条件付き UPDATE → 影響を受けた行にだけ作用する後続文」
で同時操作（同じ項目を同時にチェックしても購入履歴が1件）を保証できる。

## drizzle-kit

- `drizzle.config.ts` の `out` / `schema` に絶対パスを渡すと、2回目以降の `generate` が
  `ENOENT ... .//workspace/...` で失敗する。cwd からの相対パスで渡す。
- テーブルの削除と新規作成を同時に含むと「rename か create か」を対話で聞かれ、非対話では進めない。
  先に新規作成だけを generate し、削除は別の migration として generate する。
- 既存テーブルに新しいカラムを足しつつ NULL 許可に変える場合など、テーブル再作成の migration で
  `INSERT INTO __new_... SELECT` が旧テーブルに無いカラムを参照することがある。生成された SQL を確認し、
  新カラムは `NULL` に直す。
