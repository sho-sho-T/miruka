import { formatYearMonthJa, type MonthSummaryDto } from "@contracts/household-public";

import { BarChart } from "~/public/components/charts/bar-chart";
import { ChartFrame } from "~/public/components/charts/chart-frame";
import { formatMonthAxis, formatSignedYen, formatYen } from "~/public/lib/format";

function axisLabels(months: readonly MonthSummaryDto[]) {
  return months.map((m, i) => formatMonthAxis(m.month, i === 0 || m.month.endsWith("-01")));
}

function statusLabel(m: MonthSummaryDto): string {
  if (m.isFinal) return "確定";
  if (m.status === "empty" && m.income === null) return "未入力";
  return "入力途中";
}

function title(m: MonthSummaryDto) {
  return `${formatYearMonthJa(m.month)}（${statusLabel(m)}）`;
}

function periodLabel(months: readonly MonthSummaryDto[]) {
  if (months.length === 0) return "";
  return `${formatYearMonthJa(months[0]!.month)}〜${formatYearMonthJa(months.at(-1)!.month)}`;
}

/**
 * 月別の入金・支出（横に並べた棒）。
 * 入金 − 支出のグラフは置かない（範囲の違う数字の差で、マイナスが赤字に見えてしまうため。docs/DESIGN.md 10章）
 */
export function IncomeExpenseChart({
  months,
  height = 220,
  fixedWidth,
  title: chartTitle = "入金と支出の推移",
  action,
}: {
  months: readonly MonthSummaryDto[];
  height?: number;
  fixedWidth?: number;
  title?: string;
  action?: React.ReactNode;
}) {
  const labels = axisLabels(months);
  return (
    <ChartFrame
      title={chartTitle}
      subtitle={periodLabel(months)}
      action={action}
      legend={[
        { label: "入金", color: "var(--series-1)" },
        { label: "支出", color: "var(--series-2)" },
      ]}
      table={{
        caption: "月別の入金・支出",
        columns: ["年月", "入金", "支出", "入金と支出の差（参考）", "状態"],
        rows: months.map((m) => [
          formatYearMonthJa(m.month),
          m.income === null ? "未入力" : formatYen(m.income),
          m.expense === null ? "未入力" : formatYen(m.expense),
          m.balance === null ? "—" : formatSignedYen(m.balance),
          statusLabel(m),
        ]),
      }}
    >
      <BarChart
        ariaLabel="月別の入金と支出の棒グラフ"
        height={height}
        fixedWidth={fixedWidth}
        labelKeys={[]}
        series={[
          { key: "income", label: "入金", color: "var(--series-1)" },
          { key: "expense", label: "支出", color: "var(--series-2)" },
        ]}
        data={months.map((m, i) => ({
          key: m.month,
          label: labels[i]!,
          title: title(m),
          values: { income: m.income, expense: m.expense },
        }))}
      />
    </ChartFrame>
  );
}

/** 月別支出の推移（レポート用） */
export function MonthlyExpenseChart({
  months,
  height = 160,
  fixedWidth,
}: {
  months: readonly MonthSummaryDto[];
  height?: number;
  fixedWidth?: number;
}) {
  const labels = axisLabels(months);
  return (
    <BarChart
      ariaLabel="月別支出の棒グラフ"
      height={height}
      fixedWidth={fixedWidth}
      labelKeys={months.filter((m) => m.expense !== null).map((m) => m.month)}
      series={[{ key: "expense", label: "支出", color: "var(--series-2)" }]}
      data={months.map((m, i) => ({
        key: m.month,
        label: labels[i]!,
        title: title(m),
        values: { expense: m.expense },
      }))}
    />
  );
}
