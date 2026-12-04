# apps/web Cloudflare 本番環境構築手順

## 目的

`apps/web` を Cloudflare Workers 上の本番環境として手動で構築し、D1 と Google OAuth を含めて運用可能にする。

## 対象

- アプリ: `apps/web`
- 実行基盤: Cloudflare Workers
- データベース: Cloudflare D1
- 認証: Google OAuth

## 現状の前提

`apps/web` は Cloudflare Workers 前提で実装されている。主な依存は以下。

- Worker エントリポイント: `apps/web/src/server-entry.ts`
- Cloudflare 設定: `apps/web/wrangler.toml`
- 環境変数参照: `apps/web/src/config.ts`
- 認証設定: `apps/web/src/server/auth/config.server.ts`
- D1 マイグレーション: `packages/platform/db/d1/src/migrations/`

本番化にあたって最低限必要なのは以下。

- Cloudflare Worker
- 本番用 D1 データベース
- 本番用 secret
- Google OAuth の本番設定
- 本番ドメインまたは `workers.dev` ドメイン

## 手動構築手順

### 1. Cloudflare で本番用 D1 を作成する

Cloudflare Dashboard で D1 を新規作成する。

推奨:

- DB 名: `miruka`

作成後、以下を控える。

- `database_name`
- `database_id`

その後、`apps/web/wrangler.toml` の `[[env.production.d1_databases]]` に反映する。

補足:

- Worker のコードは `binding = "DB"` を参照する
- Cloudflare 側で実際の DB を特定するのは `database_id`
- `database_name` は設定上必要なので、Cloudflare 上の DB 名と一致させておく

### 2. production 用 secret を登録する

`apps/web` で必要な secret は以下。

- `AUTH_SECRET`
- `AUTH_GOOGLE_ID`
- `AUTH_GOOGLE_SECRET`
- `ALLOWED_GOOGLE_EMAILS` — ログインを許可する Google アカウント（カンマ区切り）。**未設定・空なら全員拒否**
- `USER_DISPLAY_NAMES` — 任意。`メール:表示名` のカンマ区切り（例: `a@example.com:たろう,b@example.com:はなこ`）

- `GEMINI_API_KEY` — 任意。AI 家計レビュー用の Google Gemini API キー。未設定ならレビューの作成だけが使えない。
  **課金を有効にしたプロジェクトのキー**を使う（無料枠は送信内容が製品改善に使われうる）
- `GEMINI_MODEL` — 任意。省略時は `gemini-3.8-flash`

実際のメールアドレスはリポジトリ（`wrangler.toml` を含む）に書かず、必ず secret で登録する。

`AUTH_SECRET` は 32 文字以上を推奨。

生成例:

```bash
openssl rand -base64 33
```

登録コマンド:

```bash
cd /workspace/apps/web
bunx wrangler secret put AUTH_SECRET --env production
bunx wrangler secret put AUTH_GOOGLE_ID --env production
bunx wrangler secret put AUTH_GOOGLE_SECRET --env production
bunx wrangler secret put ALLOWED_GOOGLE_EMAILS --env production
bunx wrangler secret put USER_DISPLAY_NAMES --env production
bunx wrangler secret put GEMINI_API_KEY --env production
```

ホワイトリストはリクエストのたびに読み直すため、変更すると既存のセッションにも即座に反映される（再デプロイ不要）。

### 3. Google OAuth を本番用に設定する

Google Cloud Console で OAuth Client を開き、Authorized redirect URI に本番 URL を追加する。

独自ドメインを使う場合:

```txt
https://<your-domain>/api/auth/callback/google
```

`workers.dev` を使う場合:

```txt
https://<worker-name>.<subdomain>.workers.dev/api/auth/callback/google
```

注意:

- OAuth の callback URL は実際の公開 URL と完全一致させる
- ドメイン変更時は Google 側も更新する

### 4. 本番用 D1 にマイグレーションを適用する

本番 DB には migration を明示的に適用する。

```bash
cd /workspace/apps/web
bunx wrangler d1 migrations apply miruka --env production --remote
```

`packages/platform/db/d1/src/migrations/` 配下の migration が順に適用される。作成されるテーブルは以下。

- Auth.js: `accounts`, `sessions`, `users`, `verification_tokens`
- ユーザー: `users_app`
- 家計: `expense_categories`, `daily_expenses`, `monthly_category_expenses`, `monthly_incomes`, `bank_accounts`, `account_balances`, `monthly_memos`, `monthly_reviews`, `review_generations`

`0002_household_initial_data.sql` で初期カテゴリ15件と、共通口座2件（`サンプル銀行・代表口座` / `サンプル銀行・貯蓄用`）が登録される。口座名・カテゴリは画面の「設定」から変更できる。
銀行口座番号やネットバンキングの認証情報は保存しない（口座は表示名と残高のみ）。

### 5. Worker を本番デプロイする

依存関係のセットアップ後、リポジトリルートからデプロイする。

```bash
cd /workspace
mise run setup
mise run deploy
```

`mise run deploy` は `apps/web` の deploy script を実行する。ローカル用コピー `apps/web/wrangler.local.toml` が残っていると、ビルドがそちらの設定（古い D1 の ID など）を使ってしまうため、その場合は `WRANGLER_CONFIG=./wrangler.toml` を付けて `apps/web` で `bun run deploy` を実行する。内部では `CLOUDFLARE_ENV=production bun run build && bunx wrangler deploy --env production` を使う。

### 6. 公開 URL を割り当てる

以下のどちらかを使う。

- `workers.dev`
- 独自ドメイン

本番運用では独自ドメインを推奨する。Google OAuth の callback URL もこの公開 URL に合わせる。

## 事前確認

デプロイ前に最低限以下を実行する。

```bash
cd /workspace
mise run typecheck -- --filter web
mise run lint -- --filter web
```

必要ならローカル確認も行う。

```bash
cd /workspace
mise run dev -- --filter web
```

## 本番化チェックリスト

- `apps/web/wrangler.toml` の production に `APP_ENV = "production"` が入っている
- production の `database_id` が local と別になっている
- 本番用 D1 が作成済み
- D1 migration を本番 DB に適用済み
- `AUTH_SECRET` を登録済み
- `AUTH_GOOGLE_ID` を登録済み
- `AUTH_GOOGLE_SECRET` を登録済み
- `ALLOWED_GOOGLE_EMAILS`（と必要なら `USER_DISPLAY_NAMES`）を登録済み
- ホワイトリストに無いアカウントでログインして拒否されることを確認した
- Google OAuth の callback URL が本番 URL と一致している
- Worker が `workers.dev` または独自ドメインで公開されている

## トラブルシュート

### ログイン時に OAuth callback error になる

確認点:

- Google OAuth の redirect URI が公開 URL と一致しているか
- `AUTH_GOOGLE_ID` と `AUTH_GOOGLE_SECRET` が production に登録されているか

### 本番で DB 接続エラーになる

確認点:

- `wrangler.toml` の production `database_id` が正しいか
- `binding = "DB"` がコードと一致しているか
- migration を本番 DB に適用済みか

### AI レビューが作れない

確認点:

- `GEMINI_API_KEY` が production に登録されているか（未設定だと画面に「まだ使えるように設定されていません」と出る）
- `0003_monthly_reviews.sql` を本番 DB に適用済みか
- Worker のログ（`bunx wrangler tail --env production`）に `Gemini API responded with HTTP <status>` が出ていないか。
  400 / 403 はキーやモデル名の誤り、429 は利用枠の上限
- 失敗の理由は `review_generations.error_code` にも残る

### 認証後に Unauthorized になる

確認点:

- `AUTH_SECRET` が production に設定されているか
- D1 に Auth.js 用テーブルが作成されているか
- callback 後に session が保存されているか

## 関連ファイル

- `apps/web/wrangler.toml`
- `apps/web/package.json`
- `apps/web/src/config.ts`
- `apps/web/src/server/auth/config.server.ts`
- `apps/web/src/server-entry.ts`
- `packages/platform/db/d1/src/migrations/`

## ユーザー登録

ホワイトリストに含まれる Google アカウントで初回ログインしたときに、`users_app` にユーザーが自動で作成される（`EnsureUser` コマンド。Google の `sub` で識別）。判定は `apps/web/src/server/auth/allowlist.ts`、リクエストごとの再判定は `apps/web/src/server/auth/identity.server.ts`。

### ログインで「このアカウントは利用できません」と表示される

- `ALLOWED_GOOGLE_EMAILS` にそのアドレスが含まれているか（大文字小文字は区別しない）
- Google アカウントのメールアドレスが確認済みか

## ローカル開発の認証バイパス

`APP_ENV=local` かつ `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` が未設定の場合、認証はバイパスされ `local@example.com`（seed.sql で登録）としてログインした状態になる。Cookie `miruka-dev-email` でユーザーを切り替えられる。
