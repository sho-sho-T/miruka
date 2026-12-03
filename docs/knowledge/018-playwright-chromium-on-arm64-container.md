---
id: 18
tags: [playwright, chromium, devcontainer, arm64]
title: arm64 の devcontainer では headless shell が SIGSEGV する（channel: "chromium" で回避）
created_at: 2026-10-24T00:00:00+09:00
updated_at: 2026-10-24T02:00:00+09:00
related_to: [21, 25]
---

# arm64 コンテナでの Playwright

`bunx playwright install chromium` で入る `chromium_headless_shell` は、arm64 の devcontainer で起動直後に
`SIGSEGV` する。同時に入る通常の chromium は動くので、`channel: "chromium"` を指定する。

```ts
use: { channel: "chromium", launchOptions: { args: ["--no-zygote", "--disable-gpu", "--disable-dev-shm-usage"] } }
```

ローカルで一時的に試すだけなら、`playwright.config.ts` を `defineConfig({ ...base, projects: [...] })` で
上書きした一時ファイルを作る（コミットしない）。`pkill -f "vite dev"` は自分のシェルも巻き込むので `"[v]ite dev"` と書く。
