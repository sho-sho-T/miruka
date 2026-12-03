---
id: 27
tags: [tanstack-start, vite, dev-server, playwright]
title: 開発サーバーで編集後に「serverFn is not a function」が出たら再起動する
created_at: 2026-12-03T21:00:00+09:00
updated_at: 2026-12-03T21:00:00+09:00
related_to: [25]
---

# 開発サーバーで編集後に「serverFn is not a function」が出たら再起動する

## 起きたこと

`vite dev` を動かしたままコンポーネントを続けて編集し、ページを**読み込み直す**と、
ハイドレーション中に `Error: serverFn is not a function` が出て、エラー画面
（`defaultErrorComponent`）に落ちることがある。サーバーのレスポンスは 500 になる。

## 原因と切り分け

- server function を参照するモジュール（`queries.ts` を経由して読む画面）を HMR した後の、
  SSR 側のモジュールの状態が古いまま残ることが原因とみられる（開発サーバー限定）
- 開発サーバーを再起動すると必ず直り、e2e（毎回サーバーを立ち上げ直す）では再現しない
- つまりアプリのバグではない。画面を確認していて出たら、まず再起動する

## 対応

- 画面をスクリーンショットで確認する前に、開発サーバーを再起動する
- プロセスを止めるとき `pkill -f "vite dev"` と書くと、そのコマンドを実行しているシェル自身にも
  一致して巻き添えで止まる。`pkill -f "[v]ite dev"` のように書く
