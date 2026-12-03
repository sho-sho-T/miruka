---
id: 21
tags: [playwright, devcontainer, service-worker, e2e]
title: playwright test は node が PATH に無いと無言で終わる／setOffline は Service Worker に効かない
created_at: 2026-10-24T02:00:00+09:00
updated_at: 2026-10-24T02:00:00+09:00
related_to: [18, 22, 25]
---

# Playwright を devcontainer で動かすときの注意

## node が PATH に無いと何も出さずに終了する

`bunx playwright test` / `bun run test:e2e` は、`node` が PATH に無いと **出力なし・終了コード 0** で終わる
（`--list` も何も表示しない）。mise で入っている node を PATH に足して実行する。

```sh
PATH=$(ls -d ~/.local/share/mise/installs/node/*/bin | head -1):$PATH ./node_modules/.bin/playwright test
```

## context.setOffline は Service Worker の fetch を止めない

`context.setOffline(true)` はページからの通信だけを遮断し、Service Worker 内の `fetch` は通ってしまう。
SW のオフラインフォールバックを確かめるときは、SW が有効になった後でサーバープロセスを止めてから遷移する。
