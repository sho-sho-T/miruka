import {
  HouseholdCommandType,
  formatYearMonthJa,
  addMonths,
  type CategoryBreakdownItemDto,
  type MonthDetailDto,
} from "@contracts/household-public";
import { useCallback, useMemo } from "react";

import { ChartFrame } from "~/public/components/charts/chart-frame";
import { DonutChart, DonutLegend, toDonutItems } from "~/public/components/charts/donut-chart";
import { useConfirm } from "~/public/components/ui/confirm";
import { Card, Pill } from "~/public/components/ui/household";
import { chipButtonTonal } from "~/public/components/ui/primitives";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import {
  amountToInput,
  formatCompactYen,
  formatPercent,
  formatSignedYen,
  formatYen,
} from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

import { AmountField } from "./amount-field";
import { SaveBar } from "./save-bar";
import { useAmountDrafts } from "./use-amount-drafts";

export function CategoryExpenses({ detail }: { detail: MonthDetailDto }) {
  const server = useMemo(
    () =>
      new Map(
        detail.categoryExpenses.map((c) => [c.categoryId, { value: c.amount, version: c.version }]),
      ),
    [detail.categoryExpenses],
  );
  const serverOf = useCallback(
    (id: string) => server.get(id) ?? { value: null, version: null },
    [server],
  );
  const drafts = useAmountDrafts(serverOf);
  useUnsavedGuard(drafts.dirty);
  const future = detail.month > detail.today.slice(0, 7);

  const liveBreakdown: CategoryBreakdownItemDto[] = detail.breakdown.map((item) => ({
    ...item,
    amount: drafts.effectiveValue(item.categoryId),
  }));

  return (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(340px, 420px) minmax(0, 1fr)" },
        gap: "4",
        alignItems: "start",
      })}
    >
      <CategoryInputList detail={detail} drafts={drafts} disabled={future} />
      <div className={css({ display: "flex", flexDirection: "column", gap: "4", minW: "0" })}>
        <Card>
          <CategoryDonut month={detail.month} breakdown={liveBreakdown} />
        </Card>
        <Card>
          <CategoryComparison month={detail.month} breakdown={liveBreakdown} />
        </Card>
      </div>
    </div>
  );
}

function CategoryInputList({
  detail,
  drafts,
  disabled,
}: {
  detail: MonthDetailDto;
  drafts: ReturnType<typeof useAmountDrafts>;
  disabled: boolean;
}) {
  const command = useHouseholdCommand();
  const confirm = useConfirm();
  const items = detail.breakdown;
  const total = items.reduce((t, i) => t + (drafts.effectiveValue(i.categoryId) ?? 0), 0);
  const enteredCount = items.filter((i) => drafts.effectiveValue(i.categoryId) !== null).length;
  const anyEntered = enteredCount > 0;
  const dailyTotal = detail.summary.expense;
  const difference = dailyTotal !== null && anyEntered ? dailyTotal - total : null;
  const blanks = items.filter((i) => i.isActive && drafts.effectiveValue(i.categoryId) === null);
  const hasErrors = Object.keys(drafts.errors).length > 0;

  const save = async () => {
    const deletions = drafts.changes.filter((c) => c.amount === null);
    if (
      deletions.length > 0 &&
      !(await confirm({
        title: `${deletions.length}件のカテゴリを未入力に戻しますか？`,
        description: `${deletions
          .map((c) => items.find((i) => i.categoryId === c.key)?.name ?? "")
          .join("、")} の金額を消します。使わなかったカテゴリは、空欄ではなく 0 を入れてください。`,
        confirmLabel: "未入力に戻す",
        destructive: true,
      }))
    )
      return;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveCategoryExpenses,
        month: detail.month,
        entries: drafts.changes.map((c) => ({
          categoryId: c.key,
          amount: c.amount,
          expectedVersion: c.expectedVersion,
        })),
      },
      { onSuccess: () => drafts.reset() },
    );
  };

  return (
    <Card title="カテゴリごとの支出" className={css({ pb: "0" })}>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mb: "3", lineHeight: "1.7" })}>
        {disabled
          ? "この月はまだ始まっていません。"
          : "家計簿アプリの「カテゴリ別の合計」を写します。使わなかったカテゴリは 0 を入れてください。"}
      </p>
      <ul className={css({ listStyle: "none" })}>
        {items.map((item, index) => {
          const id = `category-${item.categoryId}`;
          const error = drafts.errors[item.categoryId];
          const changed = item.categoryId in drafts.drafts;
          return (
            <li
              key={item.categoryId}
              className={css({
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) minmax(0, 150px)",
                alignItems: "center",
                gap: "2",
                py: "1.5",
                borderBottom: "1px solid token(colors.border.subtle)",
              })}
            >
              <label htmlFor={id} className={css({ minW: "0" })}>
                <span
                  className={css({
                    display: "flex",
                    alignItems: "center",
                    gap: "1.5",
                    fontSize: "sm",
                    fontWeight: "bold",
                  })}
                >
                  {item.name}
                  {!item.isActive && <Pill>使わない</Pill>}
                </span>
                <span className={css({ display: "block", fontSize: "xs", color: "text.tertiary" })}>
                  前月 {item.previousAmount === null ? "—" : formatYen(item.previousAmount)}
                </span>
              </label>
              <div>
                <AmountField
                  id={id}
                  index={index}
                  group="category"
                  value={drafts.textOf(item.categoryId, amountToInput)}
                  disabled={disabled}
                  invalid={!!error}
                  changed={changed}
                  describedBy={error ? `${id}-error` : undefined}
                  onChange={(text) => drafts.setText(item.categoryId, text)}
                  onPasteLines={(from, lines) =>
                    lines.forEach((line, offset) => {
                      const target = items[from + offset];
                      if (target) drafts.setText(target.categoryId, line);
                    })
                  }
                />
                {error && (
                  <div
                    id={`${id}-error`}
                    className={css({ fontSize: "xs", color: "error.text", mt: "0.5" })}
                  >
                    {error}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <SaveBar
        dirty={drafts.dirty}
        changeCount={drafts.changes.length}
        hasErrors={hasErrors}
        saving={command.isPending}
        onSave={() => void save()}
        onReset={drafts.reset}
        extra={
          blanks.length > 0 && !disabled ? (
            <button
              type="button"
              className={chipButtonTonal}
              onClick={() => blanks.forEach((b) => drafts.setText(b.categoryId, "0"))}
            >
              空欄を0円にする
            </button>
          ) : undefined
        }
        summary={
          <div
            className={css({
              display: "flex",
              flexWrap: "wrap",
              columnGap: "3",
              rowGap: "0.5",
              alignItems: "baseline",
            })}
          >
            <span>
              <span className={css({ color: "text.tertiary" })}>カテゴリ合計 </span>
              <strong className={css({ fontVariantNumeric: "tabular-nums" })}>
                {anyEntered ? formatYen(total) : "未入力"}
              </strong>
            </span>
            <span className={css({ fontSize: "xs", color: "text.tertiary" })}>
              日別支出の合計 {dailyTotal === null ? "未入力" : formatYen(dailyTotal)}
            </span>
            <span className={css({ fontSize: "xs" })}>
              {difference === null ? (
                <span className={css({ color: "text.tertiary" })}>差額 —</span>
              ) : difference === 0 ? (
                <Pill tone="success">ぴったり</Pill>
              ) : (
                <Pill>差額 {formatSignedYen(difference)}</Pill>
              )}
            </span>
          </div>
        }
      />
    </Card>
  );
}

export function CategoryDonut({
  month,
  breakdown,
  size,
  dense,
  bare,
}: {
  month: string;
  breakdown: readonly CategoryBreakdownItemDto[];
  size?: number;
  dense?: boolean;
  /** カードの見出しがあるとき、グラフ側の見出しを省く */
  bare?: boolean;
}) {
  const entered = breakdown.filter((b) => b.amount !== null);
  const total = entered.reduce((t, b) => t + (b.amount ?? 0), 0);
  const items = toDonutItems(
    entered.map((b) => ({ key: b.categoryId, label: b.name, value: b.amount ?? 0 })),
  );
  return (
    <ChartFrame
      title="カテゴリ別の内訳"
      hideHeader={bare}
      subtitle={`${formatYearMonthJa(month)}・カテゴリ別の合計に占める割合`}
      table={{
        caption: "カテゴリ別支出",
        columns: ["カテゴリ", "金額", "割合"],
        rows: breakdown.map((b) => [
          b.name,
          b.amount === null ? "未入力" : formatYen(b.amount),
          b.amount === null || total === 0 ? "—" : formatPercent(b.amount / total),
        ]),
      }}
    >
      {entered.length === 0 ? (
        <p
          className={css({ fontSize: "sm", color: "text.tertiary", py: "6", textAlign: "center" })}
        >
          カテゴリ別の金額を入れると、ここに内訳が表示されます
        </p>
      ) : (
        <div
          className={css({
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: "4",
            // 凡例が狭くなりすぎるときはドーナツの下に回す
            "& > ul": { flex: "1 1 220px" },
          })}
        >
          <DonutChart
            items={items}
            size={size}
            centerLabel="合計"
            centerValue={formatCompactYen(total)}
            ariaLabel={`${formatYearMonthJa(month)}のカテゴリ別支出のドーナツグラフ`}
          />
          <DonutLegend items={items} dense={dense} />
        </div>
      )}
    </ChartFrame>
  );
}

/** カテゴリ別の前月比較（今月と前月の横棒 + 増減） */
export function CategoryComparison({
  month,
  breakdown,
}: {
  month: string;
  breakdown: readonly CategoryBreakdownItemDto[];
}) {
  const rows = breakdown.filter((b) => b.amount !== null || b.previousAmount !== null);
  const max = Math.max(1, ...rows.flatMap((r) => [r.amount ?? 0, r.previousAmount ?? 0]));
  const previous = addMonths(month, -1);
  return (
    <ChartFrame
      title="前月との比較"
      subtitle={`${formatYearMonthJa(month)} と ${formatYearMonthJa(previous)}`}
      legend={[
        { label: "今月", color: "var(--series-1)" },
        { label: "前月", color: "var(--series-muted)" },
      ]}
    >
      {rows.length === 0 ? (
        <p
          className={css({ fontSize: "sm", color: "text.tertiary", py: "4", textAlign: "center" })}
        >
          今月か前月の金額を入れると、ここで見比べられます
        </p>
      ) : (
        <table
          className={css({
            w: "100%",
            borderCollapse: "collapse",
            fontSize: "sm",
            fontVariantNumeric: "tabular-nums",
          })}
        >
          <thead className={css({ srOnly: true })}>
            <tr>
              <th scope="col">カテゴリ</th>
              <th scope="col">今月・前月</th>
              <th scope="col">増減</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const diff =
                row.amount !== null && row.previousAmount !== null
                  ? row.amount - row.previousAmount
                  : null;
              return (
                <tr
                  key={row.categoryId}
                  className={css({ borderBottom: "1px solid token(colors.border.subtle)" })}
                >
                  <th
                    scope="row"
                    className={css({
                      textAlign: "left",
                      fontWeight: "normal",
                      py: "2",
                      pr: "2",
                      w: "30%",
                      verticalAlign: "top",
                    })}
                  >
                    {row.name}
                  </th>
                  <td className={css({ py: "2", pr: "2" })}>
                    <ComparisonBar
                      value={row.amount}
                      max={max}
                      color="var(--series-1)"
                      label="今月"
                    />
                    <ComparisonBar
                      value={row.previousAmount}
                      max={max}
                      color="var(--series-muted)"
                      label="前月"
                    />
                  </td>
                  <td
                    className={css({
                      py: "2",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                      verticalAlign: "top",
                      fontSize: "xs",
                    })}
                  >
                    {diff === null ? "—" : formatSignedYen(diff)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </ChartFrame>
  );
}

function ComparisonBar({
  value,
  max,
  color,
  label,
}: {
  value: number | null;
  max: number;
  color: string;
  label: string;
}) {
  return (
    <div className={css({ display: "flex", alignItems: "center", gap: "2", minH: "18px" })}>
      <span className={css({ srOnly: true })}>{label}</span>
      <span className={css({ flex: "1", minW: "0", display: "flex" })}>
        {value !== null && value > 0 && (
          <span
            aria-hidden="true"
            style={{ width: `${(value / max) * 100}%`, background: color }}
            className={css({ h: "8px", borderRadius: "0 4px 4px 0", minW: "2px" })}
          />
        )}
      </span>
      <span
        className={css({
          fontSize: "xs",
          color: "text.secondary",
          minW: "72px",
          textAlign: "right",
        })}
      >
        {value === null ? "—" : formatYen(value)}
      </span>
    </div>
  );
}
