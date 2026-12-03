import { formatYearMonthJa, type MonthlyTrendDto } from "@contracts/household-public";
import { useState, type ReactNode } from "react";

import { BarChart } from "~/public/components/charts/bar-chart";
import { ChartFrame } from "~/public/components/charts/chart-frame";
import { Card, Stat } from "~/public/components/ui/household";
import { chipButtonSelected, chipButtonTonal } from "~/public/components/ui/primitives";
import { formatMonthAxis, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

const chipListClass = css({ display: "flex", flexWrap: "wrap", gap: "2" });

function sum(values: readonly number[]) {
  return values.reduce((t, v) => t + v, 0);
}

function entered(amounts: readonly (number | null)[]): number[] {
  return amounts.filter((a): a is number => a !== null);
}

/** 期間内の合計がいちばん大きいカテゴリ（はじめに表示するもの） */
export function defaultCategoryId(trend: MonthlyTrendDto): string | null {
  let best: { id: string; total: number } | null = null;
  for (const c of trend.categories) {
    const total = sum(entered(c.amounts));
    if (!best || total > best.total) best = { id: c.categoryId, total };
  }
  return best?.id ?? null;
}

/** カテゴリを1つ選んで、月ごとの支出の推移を見る */
export function CategoryTrendCard({
  trend,
  action,
}: {
  trend: MonthlyTrendDto;
  action?: ReactNode;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected =
    trend.categories.find((c) => c.categoryId === picked) ??
    trend.categories.find((c) => c.categoryId === defaultCategoryId(trend)) ??
    null;
  const months = trend.months;
  const period =
    months.length > 0
      ? `${formatYearMonthJa(months[0]!.month)}〜${formatYearMonthJa(months.at(-1)!.month)}`
      : "";

  if (!selected) {
    return (
      <Card title="カテゴリごとの推移" action={action}>
        <p className={css({ fontSize: "sm", color: "text.tertiary" })}>
          カテゴリが登録されていません。
        </p>
      </Card>
    );
  }

  const values = entered(selected.amounts);
  const total = sum(values);
  const average = values.length > 0 ? Math.round(total / values.length) : null;
  const maxIndex = values.length > 0 ? selected.amounts.indexOf(Math.max(...values)) : -1;
  const labels = months.map((m, i) => formatMonthAxis(m.month, i === 0 || m.month.endsWith("-01")));

  return (
    <Card title="カテゴリごとの推移" action={action}>
      <div role="group" aria-label="表示するカテゴリ" className={chipListClass}>
        {trend.categories.map((c) => (
          <button
            key={c.categoryId}
            type="button"
            className={c.categoryId === selected.categoryId ? chipButtonSelected : chipButtonTonal}
            aria-pressed={c.categoryId === selected.categoryId}
            onClick={() => setPicked(c.categoryId)}
          >
            {c.name}
            {!c.isActive && "（使用停止）"}
          </button>
        ))}
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "3",
          my: "4",
        })}
      >
        <Stat label="期間の合計">{values.length > 0 ? formatYen(total) : "—"}</Stat>
        <Stat label="月平均" hint="入力した月で計算">
          {average === null ? "—" : formatYen(average)}
        </Stat>
        <Stat label="いちばん多い月">
          {maxIndex >= 0 ? formatYearMonthJa(months[maxIndex]!.month) : "—"}
        </Stat>
      </div>
      <ChartFrame
        title={`${selected.name}の支出の推移`}
        subtitle={period}
        table={{
          caption: "カテゴリごとの月別支出",
          columns: ["年月", ...trend.categories.map((c) => c.name)],
          rows: months.map((m, i) => [
            formatYearMonthJa(m.month),
            ...trend.categories.map((c) => {
              const amount = c.amounts[i] ?? null;
              return amount === null ? "未入力" : formatYen(amount);
            }),
          ]),
        }}
      >
        <BarChart
          ariaLabel={`${selected.name}の月別支出の棒グラフ`}
          height={220}
          labelKeys={maxIndex >= 0 ? [months[maxIndex]!.month] : []}
          series={[{ key: "amount", label: selected.name, color: "var(--series-2)" }]}
          data={months.map((m, i) => ({
            key: m.month,
            label: labels[i]!,
            title: formatYearMonthJa(m.month),
            values: { amount: selected.amounts[i] ?? null },
          }))}
        />
      </ChartFrame>
    </Card>
  );
}
