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

/** 月別の収入・支出（横に並べた棒） */
export function IncomeExpenseChart({
  months,
  height = 220,
  fixedWidth,
  title: chartTitle = "収入と支出の推移",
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
      subtitle={`${periodLabel(months)}・未入力の月は基線上の短い線`}
      action={action}
      legend={[
        { label: "収入（共通口座への入金）", color: "var(--series-1)" },
        { label: "支出（日別支出の合計）", color: "var(--series-2)" },
      ]}
      table={{
        caption: "月別の収入・支出・収支",
        columns: ["年月", "収入", "支出", "収支", "状態"],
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
        ariaLabel="月別の収入と支出の棒グラフ"
        height={height}
        fixedWidth={fixedWidth}
        labelKeys={[]}
        series={[
          { key: "income", label: "収入", color: "var(--series-1)" },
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

/** 月別の収支（マイナスは基線の下に伸びる） */
export function BalanceChart({
  months,
  height = 200,
  action,
}: {
  months: readonly MonthSummaryDto[];
  height?: number;
  action?: React.ReactNode;
}) {
  const labels = axisLabels(months);
  return (
    <ChartFrame
      title="収支の推移"
      subtitle={`${periodLabel(months)}・収支 = 収入 − 支出（どちらかが未入力の月は表示しません）`}
      action={action}
      table={{
        caption: "月別の収支",
        columns: ["年月", "収支", "状態"],
        rows: months.map((m) => [
          formatYearMonthJa(m.month),
          m.balance === null ? "—" : formatSignedYen(m.balance),
          statusLabel(m),
        ]),
      }}
    >
      <BarChart
        ariaLabel="月別の収支の棒グラフ"
        height={height}
        formatValue={formatSignedYen}
        negativeColor="var(--series-negative)"
        labelKeys={months
          .filter((m) => m.balance !== null)
          .slice(-1)
          .map((m) => m.month)}
        series={[{ key: "balance", label: "収支", color: "var(--series-1)" }]}
        data={months.map((m, i) => ({
          key: m.month,
          label: labels[i]!,
          title: title(m),
          values: { balance: m.balance },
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
