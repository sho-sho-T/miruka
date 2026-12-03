---
id: 22
tags: [web-push, cloudflare-workers, durable-objects, service-worker, playwright]
title: Web Push を Cloudflare Workers で送る・ローカルで検証するときの注意
created_at: 2026-10-27T23:50:00+09:00
updated_at: 2026-10-27T23:50:00+09:00
related_to: [15, 20, 21]
---

# Web Push を Cloudflare Workers で送る・ローカルで検証するときの注意

## web-push パッケージは使わず WebCrypto で実装する

npm の `web-push` は Node の `crypto`（`createECDH` など）と `https` に依存しており、Workers では動かない。
VAPID（RFC 8292、ES256 の JWT）と暗号化（RFC 8291 の aes128gcm）は WebCrypto だけで実装できる
（`apps/web/src/server/push/web-push.ts`）。

- ECDSA の署名結果は JWS と同じ r||s（64 bytes）なので、そのまま JWT の署名に使える
- 鍵導出は `crypto.subtle.deriveBits({ name: "HKDF", ... })` で書ける
- RFC 8291 付録 A の test vector（"When I grow up, I want to be a watermelon"）と完全一致することをユニットテストで確認している。自作の復号との往復テストだけでは、両方が同じ間違いをしていても通ってしまう

## グローバルの fetch をフィールドに入れて呼ぶと Illegal invocation になる

テスト用に差し替えられるよう `constructor(private readonly fetchFn: typeof fetch = fetch)` として
`this.fetchFn(url, init)` と呼ぶと、Workers では `this` が `globalThis` でなくなるため次のエラーになる。

```
TypeError: Illegal invocation: function called with incorrect `this` reference.
```

`(input, init) => fetch(input, init)` のように包んで保持する。モックを注入するユニットテストでは気づけず、
実際に Worker（`vite preview`）で送って初めて見つかった。

## ローカルで通知を確かめる手順

- Service Worker は本番ビルドでのみ登録しているため（`pwa.ts`）、`mise run dev` では通知を試せない。`bun run build` → `bun run preview` で確認する。DO の alarm も preview で動く
- Playwright の `browser.newContext()` はシークレットモード扱いで、Push API が使えない（`Chrome currently does not support the Push API in incognito mode`）。`chromium.launchPersistentContext(dir, { channel: "chromium", permissions: ["notifications"] })` を使う
- arm64 の devcontainer では既定の `chromium_headless_shell` が起動時に SIGSEGV で落ちる。`channel: "chromium"` を指定する
- Playwright の Chromium で購読すると endpoint が `https://jmt17.google.com/fcm/send/...` になる（本物の Chrome は `fcm.googleapis.com`）。endpoint の許可リストに無いため保存が拒否される。実際の配信まで確かめるときは、ローカルでだけ一時的に許可リストへ足して、終わったら戻す
- この endpoint に送ると Google の Push サービス経由で実際に届く。表示されたかは `(await navigator.serviceWorker.getRegistration("/")).getNotifications()` で確認できる
- 夫婦2人分の動作は、Cookie `kauka-dev-email` を分けた2つのブラウザで確かめる（受け取る側だけ persistent context にする）
