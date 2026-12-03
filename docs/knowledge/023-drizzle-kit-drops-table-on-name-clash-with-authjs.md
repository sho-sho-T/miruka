---
id: 23
tags: [drizzle, drizzle-kit, authjs, d1, migration]
title: Auth.js と同じテーブル名（accounts など）を drizzle で定義すると drizzle-kit が黙って片方を捨てる
created_at: 2026-12-03T00:00:00+09:00
updated_at: 2026-12-03T00:00:00+09:00
related_to: [1, 16]
---

# drizzle-kit のテーブル名衝突

Auth.js の D1 Adapter はテーブル名が固定（`users` / `accounts` / `sessions` / `verification_tokens`、ナレッジ 1）。
アプリ側で同じ名前のテーブルを drizzle で定義すると（例: 銀行口座を `sqliteTable("accounts", ...)` にした）、
`drizzle-kit generate` はエラーも警告も出さずに**片方の定義だけ**を採用する。

- 生成された SQL に自分のテーブルの `CREATE TABLE` が無い
- 外部キー（`account_balances.account_id → accounts.id`）が Auth.js の `accounts` を指してしまう

## 対処

- アプリ側のテーブルは衝突しない名前にする（miruka では `bank_accounts`、TS の export 名は `accountsTable`）
- 生成後は SQL を必ず目視で確認し、`CREATE TABLE` の数と FK の参照先をチェックする
