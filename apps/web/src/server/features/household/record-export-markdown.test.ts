import { buildRecordExport, type RecordExportMaterial } from "@modules/household-read-model";
import { describe, expect, test } from "vitest";

import { buildRecordExportMarkdown, recordExportFileName } from "./record-export-markdown";

function material(overrides: Partial<RecordExportMaterial> = {}): RecordExportMaterial {
  return {
    fromMonth: "2026-11",
    toMonth: "2026-12",
    today: "2026-12-03",
    categories: [
      { id: "food", name: "食費", sortOrder: 1, isActive: true, version: 1 },
      { id: "party", name: "交際費", sortOrder: 2, isActive: false, version: 1 },
    ],
    accounts: [
      { id: "m", kind: "main", name: "サンプル銀行・代表口座", sortOrder: 1, version: 1 },
      { id: "s", kind: "savings", name: "サンプル銀行・貯蓄用", sortOrder: 2, version: 1 },
    ],
    dailyExpenses: [
      { date: "2026-11-01", amount: 3200 },
      { date: "2026-11-02", amount: 0 },
      { date: "2026-12-01", amount: 1500 },
    ],
    categoryExpenses: [
      { month: "2026-11", categoryId: "food", amount: 3000 },
      { month: "2026-11", categoryId: "party", amount: 200 },
    ],
    incomes: [{ month: "2026-11", amount: 400_000 }],
    memos: [{ month: "2026-11", body: "# 旅行の月\n宿代を払った | 2泊" }],
    balances: [
      { accountId: "m", date: "2026-10-31", amount: 1_000_000 },
      { accountId: "s", date: "2026-10-31", amount: 4_000_000 },
      { accountId: "m", date: "2026-11-30", amount: 1_200_000 },
      { accountId: "s", date: "2026-11-30", amount: 4_000_000 },
    ],
    ...overrides,
  };
}

function render(overrides: Partial<RecordExportMaterial> = {}) {
  return buildRecordExportMarkdown(buildRecordExport(material(overrides)));
}

describe("buildRecordExportMarkdown", () => {
  test("見出しに期間を書き、読み方（単位・未入力と 0 円の違い・月の途中）を先に書く", () => {
    const md = render();
    expect(md.startsWith("# 共通家計の記録（2026年11月〜2026年12月）\n")).toBe(true);
    expect(md).toContain("- 期間: 2026年11月〜2026年12月（2か月）");
    expect(md).toContain("「—」はまだ記録していないことを表す。「0」は 0 円だったことを表す");
    expect(md).toContain("- 2026年12月は月の途中のため、3日までの記録");
  });

  test("表より先に、数字の前提と分析するときのお願いを書く", () => {
    const md = render();
    const premises = md.indexOf("## このデータの前提（分析の前に必ず読んでください）");
    expect(premises).toBeGreaterThan(-1);
    expect(premises).toBeLessThan(md.indexOf("## 期間のまとめ"));
    for (const phrase of [
      "個人の現金で払った共通の支出",
      "まだ引き落とされていない分は差し引いていない",
      "貯蓄用口座が増えた額だけ共通資産が増えたとは限らない",
      "赤字だと判断しない",
      "記録漏れやデータの誤りだと判断しない",
      "世帯全体の経済状況を断定しない",
    ]) {
      expect(md).toContain(phrase);
    }
    // 「収支」「収入」という、黒字・赤字や世帯収入と読める見出しは使わない（前提の「個人の収入」は別）
    expect(md).not.toMatch(/収支|\| 収入|収入の|収入:/);
  });

  test("期間のまとめと月ごとの入金・支出を、計算済みの数字で載せる", () => {
    const md = render();
    expect(md).toContain("| 入金の合計 | 400,000 | 記録のある1か月分 |");
    expect(md).toContain(
      "| 月平均の支出 | 3,200 | 終わった1か月の平均（一時的な大きな支出を含む） |",
    );
    expect(md).toContain("| いつもの月の支出 | — | 終わった月が3か月そろうと出る |");
    expect(md).toContain("| 支出の合計 | 4,700 | 記録のある2か月分 |");
    expect(md).toContain(
      "| 入金と支出の差の合計（参考） | +396,800 | 入金と支出の両方がある1か月分。共通資産の増減とは対象の期間も範囲も違うので、突き合わせない |",
    );
    expect(md).toContain(
      "| 共通資産の増減 | +200,000 | 2026年10月末 5,000,000 → 2026年11月末 5,200,000（1か月・1か月あたり +200,000）。預金残高の増減で、カードの未引き落とし分は差し引いていない |",
    );
    expect(md).toContain(
      "| 年月 | 入金 | 支出 | 入金と支出の差（参考） | 月末資産 | 前月末から | 記録の状態 |",
    );
    expect(md).toContain(
      "| 2026年11月 | 400,000 | 3,200 | +396,800 | 5,200,000 | +200,000 | 途中（日別 2/30日） |",
    );
    expect(md).toContain("| 2026年12月 | — | 1,500 | — | — | — | 月の途中（3日まで） |");
  });

  test("口座は種類の名前に置き換え、実際の口座名は出さない", () => {
    const md = render();
    expect(md).toContain("| 年月 | メイン口座 | 貯蓄口座 | 合計 |");
    expect(md).toContain("| 2026年11月 | 1,200,000 | 4,000,000 | 5,200,000 |");
    expect(md).not.toContain("サンプル銀行");
  });

  test("カテゴリは期間の合計と月ごとを載せ、使っていないカテゴリはそれと分かるようにする", () => {
    const md = render();
    expect(md).toContain("| 食費 | 3,000 | 3,000 | 94% | 1 |");
    expect(md).toContain("| 交際費（いまは使っていない） | 200 | 200 | 6% | 1 |");
    expect(md).toContain("| 2026年11月 | 3,000 | 200 | 3,200 | 0 |");
    expect(md).toContain("| 2026年12月 | — | — | — | — |");
  });

  test("日別は今日までの全日を曜日つきで載せ、未入力は —、0 円は 0", () => {
    const md = render();
    expect(md).toContain("| 2026-11-01 | 日 | 3,200 |");
    expect(md).toContain("| 2026-11-02 | 月 | 0 |");
    expect(md).toContain("| 2026-11-30 | 月 | — |");
    expect(md).toContain("| 2026-12-03 | 木 | — |");
    expect(md).not.toContain("2026-12-04");
  });

  test("メモは引用にして、本文の見出し記号で構造が崩れないようにする", () => {
    const md = render();
    expect(md).toContain("### 2026年11月\n\n> # 旅行の月\n> 宿代を払った | 2泊");
    expect(md).toContain("### 2026年12月\n\n（メモなし）");
    expect(md).not.toMatch(/^# 旅行の月/m);
  });

  test("記録が無い期間でも壊れずに出力する", () => {
    const md = render({
      dailyExpenses: [],
      categoryExpenses: [],
      incomes: [],
      memos: [],
      balances: [],
      fromMonth: "2026-12",
      toMonth: "2026-12",
    });
    expect(md).toContain("# 共通家計の記録（2026年12月）");
    expect(md).toContain("| 入金の合計 | — | 記録のある0か月分 |");
    expect(md).toContain("| 共通資産の増減 | — | 比べられる月末残高がない |");
  });

  test("ファイル名に期間を入れる", () => {
    expect(recordExportFileName("2026-01", "2026-12")).toBe("miruka_2026-01_2026-12.md");
  });
});
