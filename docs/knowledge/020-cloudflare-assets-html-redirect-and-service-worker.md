---
id: 20
tags: [cloudflare, workers-static-assets, service-worker, pwa]
title: Cloudflare の静的アセットは .html を拡張子なしへリダイレクトし、Service Worker のフォールバックが壊れる
created_at: 2026-10-24T02:00:00+09:00
updated_at: 2026-10-24T02:00:00+09:00
related_to: [22]
---

# .html のリダイレクトと Service Worker

Workers Static Assets（`vite preview` / 本番とも）は既定の `html_handling` により、
`/offline.html` へのリクエストを `/offline` へ **307 リダイレクト**する。

`cache.addAll(["/offline.html"])` はリダイレクト後のレスポンスをそのまま保存する。
リダイレクトを経たレスポンス（`response.redirected === true`）をナビゲーションの `respondWith` に返すと、
ブラウザは `net::ERR_FAILED` にする（オフライン案内ページが出ない）。

対策（`apps/web/public/sw.js`）:

- 静的 HTML は拡張子なしの URL（`/offline`）で参照する
- 念のため、プリキャッシュ時に `redirected` なら中身を `new Response(await res.blob(), { status, headers })` で詰め直してから `cache.put` する
