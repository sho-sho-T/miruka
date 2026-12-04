# Architecture

## パッケージ構成

```
apps/
└── web/                                         # TanStack Start / Cloudflare Workers

packages/
├── contracts/                                   # bounded contextの外側に対する契約API
│   ├── shared-kernel/
│   │   ├── public/
│   │   │   └── src/
│   │   │       ├── events.ts
│   │   │       ├── commands.ts
│   │   │       ├── queries.ts
│   │   │       └── index.ts
│   │   └── server/
│   │       └── src/
│   │           ├── command-bus.ts
│   │           ├── query-bus.ts
│   │           ├── event-bus.ts                 # 各BCのevent-busのmarker interface
│   │           └── index.ts
│   └── <bc>/
│       ├── public/                              # BCの契約。client/server問わず参照可能
│       │   └── src/
│       │       ├── events.ts
│       │       ├── commands.ts
│       │       ├── queries.ts
│       │       └── index.ts
│       └── server/                              # BCの契約。serverから参照可能
│           └── src/
│               ├── <bc>-command-bus.ts
│               ├── <bc>-query-bus.ts
│               ├── <bc>-event-bus.ts
│               └── index.ts
│
├── modules/                                     # bounded contextの内部実装
│   ├── shared-kernel/
│   │   ├── write/
│   │   │   ├── application/
│   │   │   │   └── src/
│   │   │   └── model/
│   │   │       └── src/
│   │   └── read/
│   │       ├── application/
│   │       │   └── src/
│   │       └── model/
│   │           └── src/
│   └── <bc>/
│       ├── write/
│       │   ├── application/
│       │   │   └── src/
│       │   │       ├── handlers/
│       │   │       └── <bc>-command-bus-impl.ts
│       │   ├── model/
│       │   │   └── src/
│       │   └── infra/
│       │       └── src/
│       └── read/
│           ├── application/
│           │   └── src/
│           │       ├── handlers/
│           │       └── <bc>-query-bus-impl.ts
│           ├── model/
│           │   └── src/
│           └── infra/
│               └── src/
│
├── platform/                                    # 特定のinfra固有の処理。modules/*-infra/から参照される
│   └── db/                                      # DB関連パッケージのグルーピングディレクトリ
│       └── d1/                                  # D1固有のDB処理
│           └── src/
│
└── lib/                                         # ドメイン知識のない共通処理や型
    ├── public-logger/                           # ロガー。client/server参照可
    │   └── src/
    └── server/
        └── di/                                  # サーバーサイドDIコンテナ
```

## パッケージリスト

| パス                                               | パッケージ名                               | 説明                                                        |
| -------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------- |
| `apps/web`                                         | -                                          | TanStack Start / Cloudflare Workers                         |
| `packages/contracts/shared-kernel`                 | `@contracts/shared-kernel`                 | ドメイン知識を伴う共通の型（`/public`, `/server` でexport） |
| `packages/contracts/<bc>`                          | `@contracts/<bc>`                          | BCの契約（`/public`, `/server` でexport）                   |
| `packages/modules/shared-kernel/write/application` | `@modules/shared-kernel-write-application` | shared-kernel write側application層                          |
| `packages/modules/shared-kernel/write/model`       | `@modules/shared-kernel-write-model`       | shared-kernel write側model層                                |
| `packages/modules/shared-kernel/read/application`  | `@modules/shared-kernel-read-application`  | shared-kernel read側application層                           |
| `packages/modules/shared-kernel/read/model`        | `@modules/shared-kernel-read-model`        | shared-kernel read側model層                                 |
| `packages/modules/<bc>/write/application`          | `@modules/<bc>-write-application`          | BC write側application層                                     |
| `packages/modules/<bc>/write/model`                | `@modules/<bc>-write-model`                | BC write側model層                                           |
| `packages/modules/<bc>/write/infra`                | `@modules/<bc>-write-infra`                | BC write側infra層                                           |
| `packages/modules/<bc>/read/application`           | `@modules/<bc>-read-application`           | BC read側application層                                      |
| `packages/modules/<bc>/read/model`                 | `@modules/<bc>-read-model`                 | BC read側model層                                            |
| `packages/modules/<bc>/read/infra`                 | `@modules/<bc>-read-infra`                 | BC read側infra層                                            |
| `packages/platform/db/d1`                          | `@platform/db-d1`                          | D1固有のDB処理                                              |
| `packages/lib/public-logger`                       | `@lib/public-logger`                       | ロガー。client/server参照可                                 |
| `packages/lib/server/di`                           | `@lib/server-di`                           | サーバーサイドDIコンテナ                                    |

## 依存ルール

- 各パッケージはTSのままexportし、依存は全てpeerDependencies。apps/webのビルド時に解決
- 依存の制限はpackage.jsonで管理

### レイヤー間

- application → model : OK
- model → application : NG
- infra → application, model : OK
- application, model → infra : NG

### BC間

- BC間の参照は contracts/\* のみ許可
- modules/<bc-A>-_ → modules/<bc-B>-_ : NG（直接参照禁止）
- modules/<bc-A>-\_ → contracts/<bc-B>/\* : OK

### platform

- modules/_-infra → platform/_ : OK
- platform/\* → modules/\*\* : NG

## 実装済みの bounded context

| BC          | 内容                                                                                                    | パッケージ                                                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`      | Google の `sub` で利用者を識別し、`users_app` に登録する（メール・表示名はログインごとに更新）          | `@contracts/user-*`, `@modules/user-*`                                                                                                                                                                |
| `household` | 夫婦の共通家計（日別支出・カテゴリ別支出・入金・口座残高・月次メモ・カテゴリ・口座名・AI 家計レビュー） | `@contracts/household-{public,server}`, `@modules/household-{write,read}-{model,application}`, `@modules/household-infra-d1`（write/read 共用）, `@modules/household-infra-gemini`（AI 家計レビュー） |

household の設計方針（集計値を永続化しない・未入力はレコードなし・楽観ロック など）は [docs/DESIGN.md](DESIGN.md) を参照。
