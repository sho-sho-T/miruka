# miruka

夫婦2人で使う、共通家計・共通資産の可視化アプリ。

- 共通口座への入金、日別支出・カテゴリ別支出、2つの共通口座の残高、月次メモを記録する
- 入金・支出・共通資産は範囲も基準も違う（支出は個人の現金払いを含み購入日で記録、資産は銀行残高）。数字を突き合わせず、支出は支出から、貯蓄は共通資産の半年〜1年の推移から読む（[docs/DESIGN.md](docs/DESIGN.md) 10章）
- ホームで「いまの共通資産合計」を確認し、きょうの支出をその場で記録できる。月のようす・ふたりで話すきっかけ・メモ・推移が続く
- 月次レポートを A4 縦1枚で印刷・PDF 保存、支出を CSV（UTF-8 BOM）で出力できる
- 「ふりかえり」で、その月の記録とメモをもとにした AI 家計レビュー（Google Gemini）を作り、保存・印刷できる。文章は AI、数字と図は記録からアプリが作る
- 「推移」で期間を選び、入金・支出・カテゴリ・資産の推移を見られる。その期間の記録を、ChatGPT や Claude などの AI に渡しやすい Markdown で書き出せる
- ログインは Google のみ。サーバー側のホワイトリストに登録した2アカウントだけが使える

設計と、要件の不明点に対して採用した方針は [docs/DESIGN.md](docs/DESIGN.md) にまとめている。

TanStack Start / Cloudflare Workers / D1 で構成している。

DDD（ドメイン駆動設計）に基づくモノレポ構成で、bounded context の分離・レイヤードアーキテクチャを採用している（[shopping_list (kauka)](https://github.com/sho-sho-T/shopping_list) と同じ構成）。

## 技術スタック

| カテゴリ              | 技術                                 |
| --------------------- | ------------------------------------ |
| フレームワーク        | TanStack Start, React 19             |
| ランタイム            | Cloudflare Workers                   |
| データベース          | Cloudflare D1 (SQLite), Drizzle ORM  |
| 認証                  | Auth.js (Google, D1 Adapter)         |
| AI                    | Google Gemini API（REST を直接呼ぶ） |
| パッケージマネージャ  | Bun                                  |
| ビルド                | Vite, Turborepo                      |
| タスクランナー        | mise                                 |
| 言語                  | TypeScript                           |
| テスト                | Vitest, Playwright                   |
| リント / フォーマット | OxLint / OxFmt                       |
| スタイリング          | Panda CSS, Ark UI, lucide-react      |

## 開発環境のセットアップ

### DevContainer（推奨）

VS Code（または Dev Containers 対応エディタ）でリポジトリを開き、「Reopen in Container」を選ぶ。コンテナ起動後、ターミナルで以下を実行する。

```bash
mise install      # bun / wrangler / prek などのツールチェイン
mise run setup    # 依存関係のインストール + ローカル D1 のマイグレーション・seed
mise run dev      # http://localhost:3000
```

詳細は [.devcontainer/README.md](.devcontainer/README.md) を参照。

### ローカル

前提: [mise](https://mise.jdx.dev/) がインストールされていること。手順は DevContainer と同じ。

### 認証（ローカル）

`.env`（コンテナ作成時に `.env.example` からコピーされる）に `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` が**未設定**なら、ローカルでは Google ログインをバイパスし、`local@example.com`（seed の「たろう（ローカル）」）として操作する。

- 利用者を切り替えるには Cookie `miruka-dev-email` に `partner@example.com`（「はなこ（ローカル）」）などを設定する
- バイパス中もホワイトリスト判定は本番と同じ処理で行う。ローカルのホワイトリストは `apps/web/wrangler.toml` の `[vars] ALLOWED_GOOGLE_EMAILS`（`local@example.com,partner@example.com`）。`stranger@example.com` は seed に存在するがホワイトリストに無いため拒否される
- seed のデータはすべて架空のもの。本番データを開発環境に持ち込まないこと
- 本番の初期データの口座名は `代表口座` / `貯蓄用口座`。seed では架空の `サンプル銀行・…` に置き換える（書き出しで口座名を出さないことを e2e で確かめるため）。seed より前に作ったローカル DB は `mise run db:seed` で入れ直せる

ローカルで実際の Google ログインを試す場合は、下の「Google 認証の設定」で作った OAuth クライアントの値を `.env` に設定し、承認済みリダイレクト URI に `http://localhost:3000/api/auth/callback/google` を追加する。`.env` には `ALLOWED_GOOGLE_EMAILS` も設定する（`apps/web/.dev.vars.example` 参照）。

## Google 認証の設定

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成し、「API とサービス」→「OAuth 同意画面」を設定する
   - User Type は「外部」、公開ステータスは「テスト」のままでよい。「テストユーザー」に夫婦2人の Google アカウントを追加する
   - スコープは `openid` / `email` / `profile` のみ
2. 「認証情報」→「OAuth クライアント ID を作成」→ 種類「ウェブ アプリケーション」
   - 承認済みのリダイレクト URI: `https://<本番ドメイン>/api/auth/callback/google`（ローカルで試すなら `http://localhost:3000/api/auth/callback/google` も）
3. 表示されたクライアント ID / シークレットを、本番は `wrangler secret put` で登録する（下記）。リポジトリには書かない

## ホワイトリスト（利用できるアカウント）の設定

ログインできるのは `ALLOWED_GOOGLE_EMAILS`（カンマ区切り）に含まれ、かつ Google 側でメールアドレスが確認済みのアカウントだけ。
判定はログイン時に加えて**すべてのリクエスト（画面・API・CSV 出力）で毎回**行う。リストから外したアカウントは、ログイン済みのセッションでも次のリクエストから拒否される。リストが空なら全員拒否する。
利用者の識別は Google の `sub`（アカウント固有 ID）で行い、メールアドレスはホワイトリスト判定にのみ使う。

本番の値は secret として登録する（実際のメールアドレスをリポジトリに書かないため）。

```bash
cd apps/web
bunx wrangler secret put ALLOWED_GOOGLE_EMAILS --env production
# 入力例: taro@example.com,hanako@example.com （実際の2人のアドレスを入力する）

bunx wrangler secret put USER_DISPLAY_NAMES --env production
# 入力例: taro@example.com:たろう,hanako@example.com:はなこ （省略時は Google のプロフィール名）
```

変更は再デプロイ不要で反映される。

## AI 家計レビュー（Gemini API）の設定

「ふりかえり」画面の AI レビューは Google Gemini API を使う。設計は [docs/DESIGN.md](docs/DESIGN.md) の8章。

1. [Google AI Studio](https://aistudio.google.com/) で API キーを作る。**課金を有効にした Google Cloud プロジェクトのキーにする**
   （無料枠では、送った内容が Google の製品改善に使われうる。有料枠では使われない）
2. 本番に secret として登録する（リポジトリには書かない）

```bash
cd apps/web
bunx wrangler secret put GEMINI_API_KEY --env production
bunx wrangler secret put GEMINI_MODEL --env production   # 任意。省略時は gemini-4-carbon
```

- キーが未設定の本番では、レビューの作成ボタンが押せない状態になる（ほかの機能には影響しない）
- ローカルでは、キーが無ければ AI を呼ばない**サンプル**のレビューが作られる（e2e もこれを使う）。
  実際の Gemini を試すときは `.env` に `GEMINI_API_KEY` を設定する。seed 以外の実データを送らないこと
- 費用の目安: 1回の作成で入力 約5千トークン・出力 数千トークン（多くて2回呼ぶ）。金額はモデルの料金表で確認すること（既定は `gemini-4-carbon`）。
  作成は手動のみ・1日10回まで・記録が変わらなければ作り直せない
- 利用量の確認:

```bash
bunx wrangler d1 execute miruka --env production --remote --command \
  "SELECT substr(started_at,1,7) AS month, status, count(*) AS n, sum(input_tokens) AS input, sum(output_tokens) AS output FROM review_generations GROUP BY 1, 2"
```

## コマンド一覧

| コマンド                    | 説明                                         |
| --------------------------- | -------------------------------------------- |
| `mise run setup`            | 依存関係をインストールし、ローカル D1 を準備 |
| `mise run dev`              | 開発サーバーを起動                           |
| `mise run test:unit`        | ユニットテストを実行                         |
| `mise run test:integration` | インテグレーションテストを実行               |
| `mise run test:e2e`         | E2E テストを実行                             |
| `mise run lint`             | 依存ルールチェック + リント                  |
| `mise run typecheck`        | 型チェック                                   |
| `mise run format`           | コードフォーマット                           |
| `mise run format:check`     | フォーマットチェック                         |
| `mise run db:generate`      | Drizzle マイグレーションを生成               |
| `mise run db:migrate`       | ローカル D1 にマイグレーションを適用         |
| `mise run db:seed`          | ローカル D1 にシードデータを投入             |
| `mise run deploy`           | Cloudflare にデプロイ                        |

特定のパッケージに絞って実行する場合は `--filter` を使う:

```bash
mise run test:unit -- --filter @modules/user-write-model
```

## デプロイ

本番環境の初回構築（D1 の作成・secret の登録・マイグレーション）は [docs/ops/cloudflare-production-web.md](docs/ops/cloudflare-production-web.md) を参照。2回目以降は次の2つ。

```bash
cd apps/web && bunx wrangler d1 migrations apply miruka --env production --remote   # 新しいマイグレーションがあるとき
cd /workspace && mise run deploy
```

## バックアップと復元

データはすべて D1（SQLite）にある。定期的に（例: 月次レポートを作った後）エクスポートしておく。

```bash
cd apps/web
# バックアップ（スキーマ + データの SQL）
bunx wrangler d1 export miruka --env production --remote --output=backup-$(date +%Y%m%d).sql
```

- バックアップファイルには家計データが含まれる。リポジトリにコミットせず、個人のストレージで保管する
- D1 の Time Travel により、過去 30 日以内の任意の時点にも戻せる: `bunx wrangler d1 time-travel restore miruka --env production --timestamp=<UNIX時刻>`

復元（空の D1 に戻す例）:

```bash
cd apps/web
bunx wrangler d1 create miruka-restore                         # 新しい DB を作り、wrangler.toml の database_id を差し替える
bunx wrangler d1 execute miruka-restore --remote --file=backup-YYYYMMDD.sql
```

既存の DB に上書きで流し込むとキー重複で失敗するため、新しい DB に復元してから切り替える。

## テスト

| 種類             | 対象                                                                                                                                                                                                                                                                            | コマンド             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| ユニット         | 集計（入金と支出・いつもの月・整合性・月末残高・資産の半年/1年の増減）、数字の前提、日付（うるう年・年跨ぎ・JST）、入力ルール、楽観ロック、CSV、ホワイトリスト、AI レビュー（事実の計算・数値の裏づけ・作成の可否・Gemini クライアント）、期間のまとめ・AI に渡す記録の書き出し | `mise run test:unit` |
| D1 統合          | 一意制約・CHECK 制約・一括保存のトランザクション・競合時に保存しないこと・AI レビューの保存と二重作成の防止（Miniflare）                                                                                                                                                        | `mise run test:unit` |
| E2E (Playwright) | 認証・認可（拒否・CSV の 403・CSRF）、一括入力、0円と未入力、メモ、印刷表示、CSV、スマートフォン幅、AI レビュー（サンプルで作成・作り直し・印刷の切り替え）、推移（期間の切り替え・記録の書き出し）                                                                             | `mise run test:e2e`  |

E2E の前に `./scripts/bin/setup-e2e-d1` で E2E 用のローカル D1 を作る。

## 新しい bounded context を追加する

`user` BC が最小の実装例。新しい BC `<bc>` を追加する場合は次を作る。

1. `packages/contracts/<bc>/{public,server}` — コマンド・クエリ・DTO・エラー、バスのインターフェース
2. `packages/modules/<bc>/{write,read}/{model,application}` と `packages/modules/<bc>/infra/d1` — ドメインモデル・ハンドラ・リポジトリ実装
3. `packages/platform/db/d1/src/schema.ts` にテーブルを追加し `mise run db:generate`
4. `apps/web/src/server/di/` にバスを登録し、`apps/web/src/server/features/<bc>/` に server function、`apps/web/src/routes/` に画面を追加

依存方向のルールは `mise run lint`（`scripts/bin/check-dep-rules`）で検査される。

## アーキテクチャ

詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を参照。本番環境の構築は [docs/ops/cloudflare-production-web.md](docs/ops/cloudflare-production-web.md)。

```
apps/
└── web/                          # TanStack Start / Cloudflare Workers

packages/
├── contracts/                    # bounded context の契約API
│   ├── shared-kernel/            # 共通の型
│   ├── household/                # 家計 BC の契約 (public / server)
│   └── user/                     # user BC の契約 (public / server)
├── modules/                      # bounded context の内部実装
│   ├── shared-kernel/            # 共通実装
│   ├── household/                # 家計 BC (write/read × application/model, infra/d1, infra/gemini)
│   └── user/                     # user BC (write × application/model, infra/d1)
├── platform/
│   └── db/d1/                    # Cloudflare D1 (Drizzle スキーマ・マイグレーション)
├── lib/                          # ドメイン知識のない共通処理
│   ├── public-logger/            # ロガー
│   └── server/di/                # DI コンテナ
└── config/                       # 共有設定 (oxlint / ts)
```
