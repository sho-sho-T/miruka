import type { MonthSummaryDto } from "@contracts/household-public";
import { CheckCircle2 } from "lucide-react";

import { Amount, Card, Notice, Pill, Stat, StatusBadge } from "~/public/components/ui/household";
import { css } from "~/styled-system/css";

/**
 * 日別支出とカテゴリ別支出の整合性。
 * 月間支出合計は日別支出の合計で、カテゴリ別は内訳（合算しない）。
 */
export function ExpenseOverview({ summary }: { summary: MonthSummaryDto }) {
  const dailyRemaining = summary.dailyExpectedDays - summary.dailyEnteredDays;
  const categoryRemaining = summary.categoryExpectedCount - summary.categoryEnteredCount;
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
        <h2 className={css({ fontSize: "md", fontWeight: "bold", flex: "1" })}>入力状況と整合性</h2>
        <StatusBadge status={summary.status} />
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: {
            base: "repeat(2, minmax(0, 1fr))",
            md: "repeat(4, minmax(0, 1fr))",
          },
          gap: "4",
        })}
      >
        <Stat
          label="月間支出合計（日別の合計）"
          hint={`入力済み ${summary.dailyEnteredDays}/${summary.dailyExpectedDays}日`}
        >
          <Amount value={summary.expense} />
        </Stat>
        <Stat
          label="カテゴリ別の合計"
          hint={`入力済み ${summary.categoryEnteredCount}/${summary.categoryExpectedCount}カテゴリ`}
        >
          <Amount value={summary.categoryTotal} />
        </Stat>
        <Stat label="差額（日別 − カテゴリ別）">
          {summary.difference === null ? (
            <span className={css({ color: "text.tertiary", fontWeight: "normal" })}>—</span>
          ) : (
            <Amount value={summary.difference} signed />
          )}
        </Stat>
        <div className={css({ display: "flex", alignItems: "center" })}>
          {summary.difference === null ? (
            <Pill>比較できません</Pill>
          ) : summary.difference === 0 ? (
            <Pill tone="success" icon={CheckCircle2}>
              合計が一致
            </Pill>
          ) : (
            <Pill tone="warning">合計が一致しません</Pill>
          )}
        </div>
      </div>
      {summary.status === "partial" && (
        <div className={css({ mt: "3" })}>
          <Notice>
            {[
              dailyRemaining > 0 && `未入力の日が${dailyRemaining}日あります。`,
              categoryRemaining > 0 && `未入力のカテゴリが${categoryRemaining}件あります。`,
              summary.difference !== null &&
                summary.difference !== 0 &&
                "日別とカテゴリ別の合計が一致していません。",
              !summary.isClosed && "月の途中のため、集計は確定していません。",
            ]
              .filter(Boolean)
              .join(" ")}
          </Notice>
        </div>
      )}
      <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "3", lineHeight: "1.7" })}>
        月間支出合計は日別支出の合計です。カテゴリ別支出は同じ支出の内訳なので、合算しません。
      </p>
    </Card>
  );
}
