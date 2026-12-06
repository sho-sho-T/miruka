import {
  addMonths,
  formatDateJa,
  formatYearMonthJa,
  type AssetOverviewDto,
  type MonthDetailDto,
  type MonthlyTrendDto,
} from "@contracts/household-public";
import { forwardRef, type ReactNode } from "react";

import { DonutChart, DonutLegend, toDonutItems } from "~/public/components/charts/donut-chart";
import { formatCompactYen, formatPercent, formatSignedYen, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

import { MonthlyExpenseChart } from "./trend-charts";

/** A4 の本文幅（210mm − 余白 10mm × 2）を px にしたもの */
const CONTENT_WIDTH_PX = Math.floor((190 * 96) / 25.4);

const sectionTitle = css({
  fontSize: "10.5pt",
  fontWeight: "bold",
  borderBottom: "1px solid #999",
  pb: "1mm",
  mb: "2mm",
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="avoid-break" style={{ marginTop: "4mm" }}>
      <h2 className={sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

function yen(value: number | null, empty = "未入力") {
  return value === null ? empty : formatYen(value);
}

/** 未入力・不一致など、確定していない理由（レポートにも明記する） */
export function reportWarnings(detail: MonthDetailDto, assets: AssetOverviewDto): string[] {
  const s = detail.summary;
  const warnings: string[] = [];
  if (s.income === null) warnings.push("共通口座への入金額が未入力です。");
  const missingDays = (s.isClosed ? s.daysInMonth : s.dailyExpectedDays) - s.dailyEnteredDays;
  if (missingDays > 0) warnings.push(`日別支出が未入力の日が${missingDays}日あります。`);
  if (s.categoryEnteredCount < s.categoryExpectedCount) {
    warnings.push(
      `カテゴリ別支出が未入力のカテゴリが${s.categoryExpectedCount - s.categoryEnteredCount}件あります。`,
    );
  }
  if (s.difference !== null && s.difference !== 0) {
    warnings.push(
      `日別支出の合計とカテゴリ別支出の合計が一致していません（差額 ${formatSignedYen(s.difference)}）。`,
    );
  }
  if (!s.isClosed) warnings.push("月の途中のため、集計は確定していません。");
  const monthEnd = assets.monthEnds.at(-1);
  if (monthEnd && monthEnd.total === null)
    warnings.push("月末残高が登録されていない口座があります。");
  return warnings;
}

const tableClass = css({
  w: "100%",
  borderCollapse: "collapse",
  fontVariantNumeric: "tabular-nums",
  fontSize: "8.5pt",
  lineHeight: "1.3",
  "& th, & td": {
    py: "0.5mm",
    px: "1.5mm",
    borderBottom: "0.5px solid #ccc",
    textAlign: "right",
    whiteSpace: "nowrap",
  },
  "& th:first-child, & td:first-child": { textAlign: "left", pl: "0" },
  "& thead th": {
    fontSize: "8pt",
    color: "#555",
    fontWeight: "bold",
    borderBottom: "1px solid #888",
  },
});

/** 月次家計レポート（A4 縦1枚を想定。白黒でも読めるよう、数値は必ず文字で示す） */
export const ReportSheet = forwardRef<
  HTMLDivElement,
  { detail: MonthDetailDto; trend: MonthlyTrendDto; assets: AssetOverviewDto }
>(function ReportSheet({ detail, trend, assets }, ref) {
  const s = detail.summary;
  const prev = detail.previousSummary;
  const entered = detail.breakdown.filter((b) => b.amount !== null);
  const categoryTotal = entered.reduce((t, b) => t + (b.amount ?? 0), 0);
  const donutItems = toDonutItems(
    entered.map((b) => ({ key: b.categoryId, label: b.name, value: b.amount ?? 0 })),
  );
  const monthEnd = assets.monthEnds.at(-1)!;
  const warnings = reportWarnings(detail, assets);
  // A4 1枚に収めるため、今月 0円のカテゴリは前月の状態ごとに1行にまとめる（省略はしない）
  const zeroWith = (previous: "zero" | "empty") =>
    detail.breakdown.filter(
      (b) =>
        b.amount === 0 &&
        (previous === "zero" ? b.previousAmount === 0 : b.previousAmount === null),
    );
  const zeroGroups = [
    { label: "今月0円・前月0円", rows: zeroWith("zero") },
    { label: "今月0円・前月未入力", rows: zeroWith("empty") },
  ].filter((g) => g.rows.length > 0);
  const folded = new Set(zeroGroups.flatMap((g) => g.rows.map((b) => b.categoryId)));
  const listedRows = detail.breakdown.filter((b) => !folded.has(b.categoryId));
  const expenseDiff = s.expense !== null && prev.expense !== null ? s.expense - prev.expense : null;

  return (
    <div ref={ref} data-testid="report-sheet">
      <header
        className={css({
          display: "flex",
          alignItems: "flex-end",
          borderBottom: "2px solid #222",
          pb: "2mm",
        })}
      >
        <div className={css({ flex: "1" })}>
          <div className={css({ fontSize: "8.5pt", color: "#555" })}>miruka 月次家計レポート</div>
          <h1 className={css({ fontSize: "18pt", fontWeight: "bold", lineHeight: "1.2" })}>
            {formatYearMonthJa(detail.month)}
          </h1>
        </div>
        <div className={css({ fontSize: "8pt", color: "#555", textAlign: "right" })}>
          作成日 {formatDateJa(detail.today)}
          <br />
          {s.isFinal ? "集計: 確定" : "集計: 入力途中（確定していません）"}
        </div>
      </header>

      {warnings.length > 0 && (
        <div
          className={css({
            mt: "3mm",
            p: "2mm",
            border: "1px solid #999",
            borderRadius: "2px",
            fontSize: "8.5pt",
          })}
        >
          <strong>※ 注意</strong>
          <ul className={css({ pl: "4mm", listStyle: "disc" })}>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <Section title="入金と支出">
        <div
          className={css({ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3mm" })}
        >
          {[
            { label: "共通口座への入金", value: yen(s.income) },
            { label: "月間支出合計（日別支出の合計）", value: yen(s.expense) },
            {
              label: "入金と支出の差（参考）",
              value: s.balance === null ? "—（未入力あり）" : formatSignedYen(s.balance),
            },
          ].map((item) => (
            <div
              key={item.label}
              className={css({ border: "1px solid #bbb", borderRadius: "2px", p: "2mm" })}
            >
              <div className={css({ fontSize: "8pt", color: "#555" })}>{item.label}</div>
              <div
                className={css({
                  fontSize: "14pt",
                  fontWeight: "bold",
                  fontVariantNumeric: "tabular-nums",
                })}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
        <p className={css({ fontSize: "8pt", color: "#555", mt: "1.5mm" })}>
          前月（{formatYearMonthJa(prev.month)}）: 入金 {yen(prev.income)} ／ 支出{" "}
          {yen(prev.expense)} ／ 差（参考）{" "}
          {prev.balance === null ? "—" : formatSignedYen(prev.balance)}
        </p>
        <p className={css({ fontSize: "7.5pt", color: "#555", mt: "1mm" })}>
          入金は共通口座に入ったお金だけ、支出は個人の現金払いも含む共通の生活費（購入日で記録）。範囲が違うため、差は黒字・赤字や貯蓄額を表しません。
        </p>
      </Section>

      <Section title="支出の内訳（カテゴリ別）">
        {entered.length === 0 ? (
          <p>カテゴリ別の支出は未入力です。</p>
        ) : (
          <div className={css({ display: "flex", gap: "5mm", alignItems: "flex-start" })}>
            <div
              className={css({
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "2mm",
                w: "50mm",
                flexShrink: 0,
              })}
            >
              <DonutChart
                items={donutItems}
                size={120}
                centerLabel="カテゴリ合計"
                centerValue={formatCompactYen(categoryTotal)}
                ariaLabel="カテゴリ別支出のドーナツグラフ"
              />
              <DonutLegend items={donutItems} dense />
            </div>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th>カテゴリ</th>
                  <th>金額</th>
                  <th>割合</th>
                  <th>前月</th>
                </tr>
              </thead>
              <tbody>
                {listedRows.map((b) => (
                  <tr key={b.categoryId}>
                    <td>{b.name}</td>
                    <td>{yen(b.amount)}</td>
                    <td>
                      {b.amount === null || categoryTotal === 0
                        ? "—"
                        : formatPercent(b.amount / categoryTotal)}
                    </td>
                    <td>{yen(b.previousAmount)}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <strong>合計</strong>
                  </td>
                  <td>
                    <strong>{formatYen(categoryTotal)}</strong>
                  </td>
                  <td>100%</td>
                  <td />
                </tr>
              </tbody>
              {zeroGroups.length > 0 && (
                <caption
                  className={css({
                    captionSide: "bottom",
                    textAlign: "left",
                    fontSize: "8pt",
                    pt: "1mm",
                    whiteSpace: "normal",
                  })}
                >
                  {zeroGroups.map((g) => (
                    <div key={g.label}>
                      {g.label}: {g.rows.map((b) => b.name).join("・")}
                    </div>
                  ))}
                </caption>
              )}
            </table>
          </div>
        )}
      </Section>

      <Section title="支出の推移（過去6か月）">
        <MonthlyExpenseChart months={trend.months} height={110} fixedWidth={CONTENT_WIDTH_PX} />
        <p className={css({ fontSize: "8.5pt", mt: "1mm" })}>
          前月との比較: {yen(prev.expense)} → {yen(s.expense)}
          {expenseDiff !== null && `（${formatSignedYen(expenseDiff)}）`}
        </p>
      </Section>

      <Section title={`共通資産（${formatYearMonthJa(detail.month)}末の残高）`}>
        <table className={tableClass}>
          <thead>
            <tr>
              <th>口座</th>
              <th>{formatYearMonthJa(detail.month)}末</th>
              <th>{formatYearMonthJa(addMonths(detail.month, -1))}末</th>
            </tr>
          </thead>
          <tbody>
            {assets.accounts.map((account) => {
              const current =
                monthEnd.balances.find((b) => b.accountId === account.id)?.amount ?? null;
              const before =
                assets.monthEnds.at(-2)?.balances.find((b) => b.accountId === account.id)?.amount ??
                null;
              return (
                <tr key={account.id}>
                  <td>{account.name}</td>
                  <td>{yen(current, "未登録")}</td>
                  <td>{yen(before, "未登録")}</td>
                </tr>
              );
            })}
            <tr>
              <td>
                <strong>共通資産合計</strong>
              </td>
              <td>
                <strong>{yen(monthEnd.total, "—")}</strong>
              </td>
              <td>{yen(assets.monthEnds.at(-2)?.total ?? null, "—")}</td>
            </tr>
          </tbody>
        </table>
        <p className={css({ fontSize: "8.5pt", mt: "1mm" })}>
          前月末からの増減:{" "}
          <strong>
            {monthEnd.change === null
              ? "—（月末残高が揃っていません）"
              : formatSignedYen(monthEnd.change)}
          </strong>
          <span className={css({ fontSize: "7.5pt", color: "#555", ml: "2mm" })}>
            預金残高の動き（カードの未引き落とし分は差し引いていません）。引き落とし時期で月ごとに振れます。
          </span>
        </p>
      </Section>

      <Section title="今月のメモ">
        {detail.memo ? (
          <p
            className={css({ whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: "1.7" })}
            data-testid="report-memo"
          >
            {detail.memo.body}
          </p>
        ) : (
          <p className={css({ color: "#777" })}>メモはありません。</p>
        )}
      </Section>
    </div>
  );
});
