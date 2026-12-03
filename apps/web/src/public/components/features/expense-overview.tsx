import { formatYearMonthJa, type MonthSummaryDto } from "@contracts/household-public";
import { CheckCircle2, Info } from "lucide-react";

import { Amount, Card, ProgressBar, StatusBadge } from "~/public/components/ui/household";
import { formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

/**
 * 支出の記録がどこまで進んだか。
 * 月間支出合計は日別支出の合計で、カテゴリ別は同じ支出の内訳（合算しない）。
 */
export function ExpenseOverview({ summary }: { summary: MonthSummaryDto }) {
  const monthLabel = formatYearMonthJa(summary.month).replace(/^\d+年/, "");
  return (
    <Card>
      <div
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "2",
          mb: "3",
          flexWrap: "wrap",
        })}
      >
        <h2 className={css({ fontSize: "md", fontWeight: "bold", flex: "1" })}>
          {monthLabel}の支出
        </h2>
        <StatusBadge status={summary.status} />
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "4",
        })}
      >
        <Progress
          label="日別の合計"
          hint="これが月間の支出合計になります"
          amount={summary.expense}
          entered={summary.dailyEnteredDays}
          expected={summary.dailyExpectedDays}
          unit="日"
        />
        <Progress
          label="カテゴリ別の合計"
          hint="同じ支出の内訳です"
          amount={summary.categoryTotal}
          entered={summary.categoryEnteredCount}
          expected={summary.categoryExpectedCount}
          unit="カテゴリ"
        />
      </div>
      <Difference summary={summary} />
    </Card>
  );
}

function Progress({
  label,
  hint,
  amount,
  entered,
  expected,
  unit,
}: {
  label: string;
  hint: string;
  amount: number | null;
  entered: number;
  expected: number;
  unit: string;
}) {
  return (
    <div className={css({ minW: "0" })}>
      <div className={css({ fontSize: "xs", color: "text.tertiary", fontWeight: "bold" })}>
        {label}
      </div>
      <div
        className={css({
          fontSize: { base: "lg", md: "2xl" },
          fontWeight: "bold",
          lineHeight: "1.3",
          mt: "0.5",
          overflowWrap: "anywhere",
        })}
      >
        <Amount value={amount} emptyLabel="これから" />
      </div>
      <div className={css({ mt: "2" })}>
        <ProgressBar value={entered} max={expected} label={`${label}の入力状況`} />
      </div>
      <div
        className={css({
          display: "flex",
          flexWrap: "wrap",
          columnGap: "2",
          fontSize: "xs",
          color: "text.tertiary",
          mt: "1",
          fontVariantNumeric: "tabular-nums",
        })}
      >
        <span>
          入力済み {entered}/{expected}
          {unit}
        </span>
        <span className={css({ display: { base: "none", md: "inline" } })}>{hint}</span>
      </div>
    </div>
  );
}

/** 日別とカテゴリ別の合計の突き合わせ。ずれは「間違い」ではなく「あと少し」として伝える */
function Difference({ summary }: { summary: MonthSummaryDto }) {
  const box = css({
    mt: "4",
    display: "flex",
    gap: "2",
    alignItems: "flex-start",
    px: "3",
    py: "2.5",
    borderRadius: "md",
    fontSize: "sm",
    lineHeight: "1.6",
  });
  if (summary.difference === null) return null;
  if (summary.difference === 0) {
    return (
      <p className={`${box} ${css({ bg: "success.subtle", color: "success.text" })}`}>
        <CheckCircle2 size={18} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
        <span>
          <strong>日別とカテゴリ別の合計がぴったり合っています。</strong>
        </span>
      </p>
    );
  }
  const daysLeft = summary.dailyExpectedDays - summary.dailyEnteredDays;
  const categoriesLeft = summary.categoryExpectedCount - summary.categoryEnteredCount;
  const stillEntering = daysLeft > 0 || categoriesLeft > 0 || !summary.isClosed;
  return (
    <p className={`${box} ${css({ bg: "bg.subtle", color: "text.secondary" })}`}>
      <Info size={18} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
      <span>
        {summary.difference > 0 ? (
          <>
            日別の合計のほうが <strong>{formatYen(summary.difference)}</strong> 多くなっています。
          </>
        ) : (
          <>
            カテゴリ別の合計のほうが <strong>{formatYen(-summary.difference)}</strong>{" "}
            多くなっています。
          </>
        )}
        {stillEntering
          ? "入力がそろうまでは、ずれていて大丈夫です。"
          : "どちらかに入れ忘れや写し間違いがないか、見比べてみてください。"}
      </span>
    </p>
  );
}
