# miruka

TanStack Start / Cloudflare Workers / D1 を使ったフルスタック Web アプリケーション。

DDD（ドメイン駆動設計）に基づくモノレポ構成で、bounded context の分離・レイヤードアーキテクチャを採用している（[shopping_list (kauka)](https://github.com/sho-sho-T/shopping_list) と同じ構成）。

## 技術スタック

| カテゴリ              | 技術                                |
| --------------------- | ----------------------------------- |
| フレームワーク        | TanStack Start, React 19            |
| ランタイム            | Cloudflare Workers                  |
| データベース          | Cloudflare D1 (SQLite), Drizzle ORM |
| 認証                  | Auth.js (Google, D1 Adapter)        |
| パッケージマネージャ  | Bun                                 |
| ビルド                | Vite, Turborepo                     |
| タスクランナー        | mise                                |
| 言語                  | TypeScript                          |
| テスト                | Vitest, Playwright                  |
| リント / フォーマット | OxLint / OxFmt                      |
| スタイリング          | Panda CSS, Ark UI, lucide-react     |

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

### 認証

`.env`（コンテナ作成時に `.env.example` からコピーされる）に `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` が**未設定**なら、ローカルでは認証がバイパスされ `local@example.com` としてログインした状態になる。Google ログインを試す場合は `.env` に値を設定する。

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
│   └── user/                     # user BC の契約 (public / server)
├── modules/                      # bounded context の内部実装
│   ├── shared-kernel/            # 共通実装
│   └── user/                     # user BC (write × application/model, infra/d1)
├── platform/
│   └── db/d1/                    # Cloudflare D1 (Drizzle スキーマ・マイグレーション)
├── lib/                          # ドメイン知識のない共通処理
│   ├── public-logger/            # ロガー
│   └── server/di/                # DI コンテナ
└── config/                       # 共有設定 (oxlint / ts)
```
