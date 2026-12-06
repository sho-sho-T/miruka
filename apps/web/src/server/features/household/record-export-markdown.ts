import {
  dayOfWeek,
  formatYearMonthJa,
  renderAnalysisGuidelines,
  renderPremises,
  type AccountKind,
  type MonthSummaryDto,
  type RecordExportDto,
} from "@contracts/household-public";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;
const numberFormatter = new Intl.NumberFormat("ja-JP");

/** 未入力（記録なし）の表し方 */
const EMPTY = "—";

const ACCOUNT_LABELS: Record<AccountKind, string> = {
  main: "メイン口座",
  savings: "貯蓄口座",
};

function yen(value: number | null): string {
  return value === null ? EMPTY : numberFormatter.format(value);
}

function signedYen(value: number | null): string {
  if (value === null) return EMPTY;
  return value > 0 ? `+${numberFormatter.format(value)}` : numberFormatter.format(value);
}

function percent(share: number | null): string {
  return share === null ? EMPTY : `${Math.round(share * 100)}%`;
}

/** 表のセル。表を壊す | と改行を取り除く */
function cell(value: string): string {
  return value.replaceAll("|", "／").replaceAll(/\r?\n/g, " ");
}

function table(
  header: readonly string[],
  align: readonly ("left" | "right")[],
  rows: readonly (readonly string[])[],
): string {
  const line = (values: readonly string[]) => `| ${values.map(cell).join(" | ")} |`;
  return [
    line(header),
    `|${align.map((a) => (a === "right" ? "---:" : "---")).join("|")}|`,
    ...rows.map(line),
  ].join("\n");
}

function statusText(m: MonthSummaryDto, today: string): string {
  if (!m.isClosed) {
    return m.month === today.slice(0, 7)
      ? `月の途中（${Number(today.slice(8, 10))}日まで）`
      : "これから";
  }
  if (m.status === "empty" && m.income === null) return "記録なし";
  const missing: string[] = [];
  if (m.income === null) missing.push("入金がまだ");
  if (m.dailyEnteredDays < m.daysInMonth) {
    missing.push(`日別 ${m.dailyEnteredDays}/${m.daysInMonth}日`);
  }
  if (m.categoryEnteredCount < m.categoryExpectedCount) {
    missing.push(`カテゴリ ${m.categoryEnteredCount}/${m.categoryExpectedCount}`);
  }
  if (m.difference !== null && m.difference !== 0) {
    missing.push(`日別とカテゴリ別の差額 ${signedYen(m.difference)}円`);
  }
  return missing.length === 0 ? "そろっている" : `途中（${missing.join("、")}）`;
}

/** メモ本文を引用にする（本文の見出し記号などで全体の構造が崩れないように） */
function quote(body: string): string {
  return body
    .split(/\r?\n/)
    .map((line) => (line.trim() === "" ? ">" : `> ${line}`))
    .join("\n");
}

function categoryName(c: RecordExportDto["categories"][number]): string {
  return c.isActive ? c.name : `${c.name}（いまは使っていない）`;
}

function periodTitle(data: RecordExportDto): string {
  return data.fromMonth === data.toMonth
    ? formatYearMonthJa(data.fromMonth)
    : `${formatYearMonthJa(data.fromMonth)}〜${formatYearMonthJa(data.toMonth)}`;
}

/**
 * AI（ChatGPT・Claude など）に渡すための、期間の記録の Markdown。
 * 前提（何をどの範囲・どの基準で記録しているか、数字の意味、未入力の扱い）を先に書き、
 * 数字はすべてアプリで計算したものを載せる。前提の文面は画面・AI 家計レビューと共通（HOUSEHOLD_PREMISES）。
 */
export function buildRecordExportMarkdown(data: RecordExportDto): string {
  const { summary, today } = data;
  const currentMonth = today.slice(0, 7);
  const includesCurrentMonth = data.fromMonth <= currentMonth && currentMonth <= data.toMonth;
  const accountLabels = data.accountKinds.map((kind) => ACCOUNT_LABELS[kind]);
  const sections: string[] = [];

  sections.push(
    [
      `# 共通家計の記録（${periodTitle(data)}）`,
      "",
      "夫婦2人の共通家計の記録です。共通口座への入金、日々の支出、カテゴリ別の支出、共通口座の月末残高、月ごとのメモをまとめています。",
      "",
      `- 期間: ${periodTitle(data)}（${summary.monthCount}か月）`,
      `- 出力日: ${today}`,
    ].join("\n"),
  );

  sections.push(
    [
      "## このデータの前提（分析の前に必ず読んでください）",
      "",
      "入金・支出・共通資産は、集計の範囲も記録の基準も違います。数字どうしが一致しないのは、多くの場合この違いによるものです。",
      "",
      renderPremises(),
      "",
      "### 分析するときのお願い",
      "",
      renderAnalysisGuidelines(),
    ].join("\n"),
  );

  sections.push(
    [
      "## 表の読み方",
      "",
      "- 金額の単位はすべて円",
      "- 入金: 共通口座への入金の合計（月ごとに1つの金額で記録）",
      "- 支出: 日別に記録した支出の合計",
      "- 入金と支出の差（参考）: 入金 − 支出。範囲の違う2つの数字の差なので、黒字・赤字や貯蓄額を表さない",
      "- カテゴリ別の支出は、日別の支出とは別に月ごとに記録している。2つの合計が合わない月は「差額」として示す",
      `- 「${EMPTY}」はまだ記録していないことを表す。「0」は 0 円だったことを表す`,
      `- 月末資産: ${accountLabels.join("と")}の、月末日の残高の合計。月末日の記録が無い月は「${EMPTY}」`,
      "- 月平均と「いつもの月」は、終わった月だけで計算している。「いつもの月」は中央値（金額の順に並べた真ん中の値）で、臨時の入金や一時的な大きな支出に引っ張られにくい",
      ...(includesCurrentMonth
        ? [
            `- ${formatYearMonthJa(currentMonth)}は月の途中のため、${Number(today.slice(8, 10))}日までの記録`,
          ]
        : []),
    ].join("\n"),
  );

  const assets = summary.assets;
  sections.push(
    [
      "## 期間のまとめ",
      "",
      table(
        ["項目", "金額", "備考"],
        ["left", "right", "left"],
        [
          ["入金の合計", yen(summary.incomeTotal), `記録のある${summary.incomeMonths}か月分`],
          ["支出の合計", yen(summary.expenseTotal), `記録のある${summary.expenseMonths}か月分`],
          [
            "月平均の入金",
            yen(summary.averageIncome),
            `終わった${summary.averageIncomeMonths}か月の平均（臨時の入金を含む）`,
          ],
          [
            "いつもの月の入金",
            yen(summary.typicalIncome),
            summary.typicalIncome === null
              ? "終わった月が3か月そろうと出る"
              : `終わった${summary.averageIncomeMonths}か月の中央値`,
          ],
          [
            "月平均の支出",
            yen(summary.averageExpense),
            `終わった${summary.averageExpenseMonths}か月の平均（一時的な大きな支出を含む）`,
          ],
          [
            "いつもの月の支出",
            yen(summary.typicalExpense),
            summary.typicalExpense === null
              ? "終わった月が3か月そろうと出る"
              : `終わった${summary.averageExpenseMonths}か月の中央値`,
          ],
          [
            "共通資産の増減",
            assets ? signedYen(assets.change) : EMPTY,
            assets
              ? `${formatYearMonthJa(assets.startMonth)}末 ${yen(assets.startTotal)} → ${formatYearMonthJa(assets.endMonth)}末 ${yen(assets.endTotal)}（${assets.months}か月・1か月あたり ${signedYen(assets.changePerMonth)}）。預金残高の増減で、カードの未引き落とし分は差し引いていない`
              : "比べられる月末残高がない",
          ],
          [
            "入金と支出の差の合計（参考）",
            signedYen(summary.balanceTotal),
            `入金と支出の両方がある${summary.balanceMonths}か月分。共通資産の増減とは対象の期間も範囲も違うので、突き合わせない`,
          ],
        ],
      ),
    ].join("\n"),
  );

  sections.push(
    [
      "## 月ごとの入金・支出・月末資産",
      "",
      table(
        ["年月", "入金", "支出", "入金と支出の差（参考）", "月末資産", "前月末から", "記録の状態"],
        ["left", "right", "right", "right", "right", "right", "left"],
        data.months.map((m) => [
          formatYearMonthJa(m.summary.month),
          yen(m.summary.income),
          yen(m.summary.expense),
          signedYen(m.summary.balance),
          yen(m.monthEnd.total),
          signedYen(m.monthEnd.change),
          statusText(m.summary, today),
        ]),
      ),
      "",
      "- 「前月末から」は単月の預金残高の動き。カードの引き落とし時期で振れるので、その月の貯蓄額としては読まない",
    ].join("\n"),
  );

  sections.push(
    [
      "## 月末残高（口座別）",
      "",
      table(
        ["年月", ...accountLabels, "合計"],
        ["left", ...accountLabels.map(() => "right" as const), "right"],
        data.months.map((m) => [
          formatYearMonthJa(m.summary.month),
          ...m.monthEnd.balances.map((b) => yen(b.amount)),
          yen(m.monthEnd.total),
        ]),
      ),
      "",
      "- 口座ごとの増減には、2つの口座のあいだの移動が含まれる（貯蓄口座が増えた額は、貯蓄額ではない）",
    ].join("\n"),
  );

  sections.push(
    [
      "## カテゴリ別の支出",
      "",
      "### 期間の合計",
      "",
      table(
        ["カテゴリ", "合計", "月平均", "割合", "記録した月数"],
        ["left", "right", "right", "right", "right"],
        data.categories.map((c) => [
          categoryName(c),
          yen(c.total),
          yen(c.average),
          percent(c.share),
          String(c.enteredMonths),
        ]),
      ),
      "",
      "- 月平均は、そのカテゴリを記録した月の平均",
      "- 割合は、期間のカテゴリ別支出の合計に対するもの",
      "",
      "### 月ごと",
      "",
      table(
        ["年月", ...data.categories.map(categoryName), "カテゴリ合計", "日別の合計との差額"],
        ["left", ...data.categories.map(() => "right" as const), "right", "right"],
        data.months.map((m) => [
          formatYearMonthJa(m.summary.month),
          ...m.categoryAmounts.map(yen),
          yen(m.summary.categoryTotal),
          signedYen(m.summary.difference),
        ]),
      ),
    ].join("\n"),
  );

  const dailySections = data.months
    .filter((m) => m.days.length > 0)
    .map((m) =>
      [
        `### ${formatYearMonthJa(m.summary.month)}`,
        "",
        table(
          ["日付", "曜日", "支出"],
          ["left", "left", "right"],
          m.days.map((d) => [d.date, WEEKDAYS[dayOfWeek(d.date)]!, yen(d.amount)]),
        ),
      ].join("\n"),
    );
  sections.push(
    ["## 日別の支出", "", ...(dailySections.length > 0 ? dailySections : ["（記録なし）"])].join(
      "\n\n",
    ),
  );

  sections.push(
    [
      "## 月ごとのメモ",
      "",
      "ふたりがその月に書いたメモです。支出が多かった理由などが書かれていることがあります。",
      ...data.months.map(
        (m) =>
          `### ${formatYearMonthJa(m.summary.month)}\n\n${m.memo === null ? "（メモなし）" : quote(m.memo)}`,
      ),
    ].join("\n\n"),
  );

  return `${sections.join("\n\n")}\n`;
}

export function recordExportFileName(fromMonth: string, toMonth: string): string {
  return `miruka_${fromMonth}_${toMonth}.md`;
}
