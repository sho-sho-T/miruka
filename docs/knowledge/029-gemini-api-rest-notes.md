---
id: 29
tags: [gemini, ai, api, cloudflare-workers, privacy]
title: Gemini API を REST で呼ぶときの注意（出力形式の指定・データの扱い・エラー）
created_at: 2026-12-04T00:00:00+09:00
updated_at: 2026-12-04T00:00:00+09:00
related_to: [30]
---

# Gemini API（generateContent）を REST で呼ぶ

AI 家計レビュー（`packages/modules/household/infra/gemini`）は SDK を使わず `fetch` で呼んでいる
（Workers でそのまま動き、依存が増えない）。2026-12 時点で調べたこと。

## 出力を JSON にそろえる指定は、世代で場所が違う

- 新しいドキュメントの REST 例: `generationConfig.responseFormat.text.{ mimeType: "APPLICATION_JSON", schema }`
- 以前からの形: `generationConfig.responseMimeType: "application/json"` + `responseJsonSchema`（さらに古い `responseSchema` は型名が大文字）
- 知らないフィールドを送ると **400 INVALID_ARGUMENT**

実キーでの疎通は未確認のため、`GeminiReviewWriter` は「新しい形 → 以前の形 → 指定なし」の順に試し、400 なら次に切り替える
（うまくいった形はインスタンスで覚える）。どの形でも、返ってきた JSON は zod（`ReviewContentSchema`）で検証する。
**API キーの誤りも 400 で返る**ので、400 が続くときはキーとモデル名を先に疑う。

## その他

- API キーは `x-goog-api-key` ヘッダで送る（`?key=` だと URL としてログに残りうる）
- Gemini 3.6 Flash 以降は `temperature` などのサンプリング指定が無視される。送らない
- `gemini-3.8-flash` は思考（thinking）が既定で有効。思考のトークンも出力として課金され、`usageMetadata.thoughtsTokenCount` に出る
- `gemini-4-carbon` も思考が既定で有効（既定は `medium`、切ることはできず `low` が最小）。**応答に数分かかることがある**。
  60 秒のタイムアウトでは 2 回続けて `timeout` になった（Google 側には入力トークンだけが計上され、出力は受け取れない）。
  `generationConfig.thinkingConfig.thinkingLevel: "low"` を送り、1 回の待ち時間を 240 秒にしている。
  同期の generateContent はサーバー側が 10 分で接続を閉じる
- 構造化出力の JSON スキーマのうち `minLength` / `maxLength` などは黙って無視される。長さは受け取った側（zod）で確かめる
- 応答の本文は `candidates[0].content.parts[].text`（`thought: true` の part は除く）。
  安全フィルタで止まると `promptFeedback.blockReason` か `finishReason: "SAFETY"` などになり、本文が無い
- エラー本文には送った内容が含まれうるので、ログにはステータスだけを出す

## データの扱い（無料枠と有料枠）

- **無料枠**: 送った内容と応答が Google の製品改善に使われうる（人が読むこともある）
- **有料枠**（課金を有効にした Cloud プロジェクトのキー）: 製品改善には使われない（不正利用の検知のための短期間のログのみ）

家計の内容とメモを送るので、本番は必ず課金を有効にしたプロジェクトのキーを使う。
