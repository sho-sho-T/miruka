import {
  HouseholdCommandType,
  datesOfMonth,
  dayOfWeek,
  formatYearMonthJa,
  type MonthDetailDto,
} from "@contracts/household-public";
import { useCallback, useMemo, useState } from "react";

import { BarChart } from "~/public/components/charts/bar-chart";
import { ChartFrame } from "~/public/components/charts/chart-frame";
import { Card, Pill } from "~/public/components/ui/household";
import { Segmented } from "~/public/components/ui/primitives";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import {
  WEEKDAYS,
  amountToInput,
  formatCompactYen,
  formatDateShort,
  formatYen,
} from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

import { AmountField } from "./amount-field";
import { SaveBar } from "./save-bar";
import { useAmountDrafts } from "./use-amount-drafts";

type View = "input" | "calendar" | "chart";

/** 日別支出: 月単位の一括入力（一覧）・カレンダー・棒グラフ */
export function DailyExpenses({ detail }: { detail: MonthDetailDto }) {
  const [view, setView] = useState<View>("input");
  const [focusDate, setFocusDate] = useState<string | null>(null);
  const server = useMemo(
    () =>
      new Map(detail.dailyExpenses.map((d) => [d.date, { value: d.amount, version: d.version }])),
    [detail.dailyExpenses],
  );
  const serverOf = useCallback(
    (date: string) => server.get(date) ?? { value: null, version: null },
    [server],
  );
  const drafts = useAmountDrafts(serverOf);
  useUnsavedGuard(drafts.dirty);

  const dates = datesOfMonth(detail.month);
  const effective = dates.map((date) => ({ date, value: drafts.effectiveValue(date) }));

  return (
    <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
      <div className={css({ display: { lg: "none" } })}>
        <Segmented<View>
          label="日別支出の表示"
          value={view}
          onChange={setView}
          options={[
            { value: "input", label: "一覧で入力" },
            { value: "calendar", label: "カレンダー" },
            { value: "chart", label: "グラフ" },
          ]}
        />
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: {
            base: "minmax(0, 1fr)",
            lg: "minmax(340px, 420px) minmax(0, 1fr)",
          },
          gap: "4",
          alignItems: "start",
        })}
      >
        <div
          className={css({ display: { base: view === "input" ? "block" : "none", lg: "block" } })}
        >
          <DailyInputList detail={detail} dates={dates} drafts={drafts} focusDate={focusDate} />
        </div>
        <div className={css({ display: "flex", flexDirection: "column", gap: "4", minW: "0" })}>
          <div
            className={css({
              display: { base: view === "calendar" ? "block" : "none", lg: "block" },
            })}
          >
            <Card>
              <DailyCalendar
                month={detail.month}
                today={detail.today}
                values={effective}
                onSelect={(date) => {
                  setView("input");
                  setFocusDate(date);
                }}
              />
            </Card>
          </div>
          <div
            className={css({ display: { base: view === "chart" ? "block" : "none", lg: "block" } })}
          >
            <Card>
              <DailyChart month={detail.month} today={detail.today} values={effective} />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function DailyInputList({
  detail,
  dates,
  drafts,
  focusDate,
}: {
  detail: MonthDetailDto;
  dates: string[];
  drafts: ReturnType<typeof useAmountDrafts>;
  focusDate: string | null;
}) {
  const command = useHouseholdCommand();
  const editable = dates.filter((date) => date <= detail.today);
  const total = editable.reduce((t, date) => t + (drafts.effectiveValue(date) ?? 0), 0);
  const entered = editable.filter((date) => drafts.effectiveValue(date) !== null).length;
  const hasErrors = Object.keys(drafts.errors).length > 0;

  const save = () => {
    const deletions = drafts.changes.filter((c) => c.amount === null).length;
    if (deletions > 0 && !window.confirm(`${deletions}日分を未入力に戻します。よろしいですか？`))
      return;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveDailyExpenses,
        month: detail.month,
        entries: drafts.changes.map((c) => ({
          date: c.key,
          amount: c.amount,
          expectedVersion: c.expectedVersion,
        })),
      },
      { onSuccess: () => drafts.reset() },
    );
  };

  return (
    <Card title="日ごとの支出を入力" className={css({ pb: "0" })}>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mb: "3", lineHeight: "1.7" })}>
        家計簿アプリの日別合計を転記します。空欄は「未入力」、支出が無い日は 0 を入力します。Enter
        で次の日へ移動、複数行の貼り付けで連続入力できます。
      </p>
      <ol className={css({ listStyle: "none", display: "flex", flexDirection: "column" })}>
        {dates.map((date, index) => {
          const future = date > detail.today;
          const value = drafts.effectiveValue(date);
          const error = drafts.errors[date];
          const changed = date in drafts.drafts;
          const weekday = dayOfWeek(date);
          return (
            <li
              key={date}
              className={css({
                display: "grid",
                gridTemplateColumns: "76px minmax(0, 1fr) 64px",
                alignItems: "center",
                gap: "2",
                py: "1",
                borderBottom: "1px solid token(colors.border.subtle)",
              })}
            >
              <label
                htmlFor={`daily-${date}`}
                className={css({
                  fontSize: "sm",
                  fontWeight: weekday === 0 || weekday === 6 ? "bold" : "normal",
                  color: future ? "text.disabled" : "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                })}
              >
                {formatDateShort(date)}
              </label>
              <div>
                <AmountField
                  id={`daily-${date}`}
                  index={index}
                  group="daily"
                  value={future ? "" : drafts.textOf(date, amountToInput)}
                  disabled={future}
                  invalid={!!error}
                  changed={changed}
                  onChange={(text) => drafts.setText(date, text)}
                  onPasteLines={(from, lines) => {
                    lines.forEach((line, offset) => {
                      const target = dates[from + offset];
                      if (target && target <= detail.today) drafts.setText(target, line);
                    });
                  }}
                  label={`${formatDateShort(date)}の支出`}
                />
                {error && (
                  <div className={css({ fontSize: "xs", color: "error.text", mt: "0.5" })}>
                    {error}
                  </div>
                )}
                {focusDate === date && <AutoFocus id={`daily-${date}`} />}
              </div>
              <div className={css({ textAlign: "right" })}>
                {future ? (
                  <span className={css({ fontSize: "xs", color: "text.disabled" })}>—</span>
                ) : value === null ? (
                  <Pill>未入力</Pill>
                ) : changed ? (
                  <Pill tone="warning">変更</Pill>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <SaveBar
        dirty={drafts.dirty}
        changeCount={drafts.changes.length}
        hasErrors={hasErrors}
        saving={command.isPending}
        onSave={save}
        onReset={drafts.reset}
        summary={
          <>
            <span className={css({ color: "text.tertiary" })}>月間合計 </span>
            <strong className={css({ fontSize: "md", fontVariantNumeric: "tabular-nums" })}>
              {formatYen(total)}
            </strong>
            <span className={css({ color: "text.tertiary", ml: "2", fontSize: "xs" })}>
              入力済み {entered}/{editable.length}日
            </span>
          </>
        }
      />
    </Card>
  );
}

function AutoFocus({ id }: { id: string }) {
  return (
    <span
      ref={(node) => {
        if (!node) return;
        const input = document.getElementById(id) as HTMLInputElement | null;
        requestAnimationFrame(() => input?.focus());
      }}
      hidden
    />
  );
}

/** カレンダー表示。未入力（—）と 0 円を区別して表示する */
export function DailyCalendar({
  month,
  today,
  values,
  onSelect,
}: {
  month: string;
  today: string;
  values: readonly { date: string; value: number | null }[];
  onSelect?: (date: string) => void;
}) {
  const leading = dayOfWeek(`${month}-01`);
  const cells: ({ date: string; value: number | null } | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...values,
  ];
  return (
    <div>
      <h3 className={css({ fontSize: "sm", fontWeight: "bold", mb: "2" })}>
        {formatYearMonthJa(month)}のカレンダー
      </h3>
      <div
        role="grid"
        aria-label={`${formatYearMonthJa(month)}の日別支出`}
        className={css({
          display: "grid",
          gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
          gap: "1",
        })}
      >
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            role="columnheader"
            className={css({
              textAlign: "center",
              fontSize: "xs",
              color: "text.tertiary",
              py: "1",
            })}
          >
            {w}
          </div>
        ))}
        {cells.map((cell, i) => {
          if (!cell) return <div key={`blank-${i}`} />;
          const future = cell.date > today;
          const day = Number(cell.date.slice(8));
          const label = future ? "" : cell.value === null ? "—" : formatCompactYen(cell.value);
          const content = (
            <>
              <span className={css({ fontSize: "xs", color: "text.tertiary" })}>{day}</span>
              <span
                className={css({
                  fontSize: { base: "11px", md: "xs" },
                  fontWeight: "bold",
                  fontVariantNumeric: "tabular-nums",
                  color: cell.value === null ? "text.disabled" : "text.primary",
                  whiteSpace: "nowrap",
                })}
              >
                {label}
              </span>
            </>
          );
          const cellClass = css({
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5",
            minH: "52px",
            px: "0.5",
            borderRadius: "sm",
            border: "none",
            bg: future ? "transparent" : cell.value === null ? "bg.subtle" : "bg.muted",
            outline: cell.date === today ? "2px solid token(colors.border.primary)" : "none",
            outlineOffset: "-2px",
            cursor: onSelect && !future ? "pointer" : "default",
            minW: "0",
          });
          const ariaLabel = `${formatDateShort(cell.date)} ${future ? "" : cell.value === null ? "未入力" : formatYen(cell.value)}`;
          return onSelect && !future ? (
            <button
              key={cell.date}
              type="button"
              role="gridcell"
              aria-label={ariaLabel}
              className={cellClass}
              onClick={() => onSelect(cell.date)}
            >
              {content}
            </button>
          ) : (
            <div key={cell.date} role="gridcell" aria-label={ariaLabel} className={cellClass}>
              {content}
            </div>
          );
        })}
      </div>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "2" })}>
        「—」は未入力の日です。
      </p>
    </div>
  );
}

export function DailyChart({
  month,
  today,
  values,
  height = 200,
  fixedWidth,
}: {
  month: string;
  today: string;
  values: readonly { date: string; value: number | null }[];
  height?: number;
  fixedWidth?: number;
}) {
  const past = values.filter((v) => v.date <= today);
  return (
    <ChartFrame
      title="日別支出の推移"
      subtitle={`${formatYearMonthJa(month)}（未入力の日は基線上の短い線）`}
      table={{
        caption: "日別支出",
        columns: ["日付", "支出"],
        rows: past.map((v) => [
          formatDateShort(v.date),
          v.value === null ? "未入力" : formatYen(v.value),
        ]),
      }}
    >
      <BarChart
        ariaLabel={`${formatYearMonthJa(month)}の日別支出の棒グラフ`}
        height={height}
        fixedWidth={fixedWidth}
        series={[{ key: "expense", label: "支出", color: "var(--series-2)" }]}
        data={values.map((v) => ({
          key: v.date,
          label: String(Number(v.date.slice(8))),
          title: formatDateShort(v.date),
          values: v.date > today ? {} : { expense: v.value },
        }))}
      />
    </ChartFrame>
  );
}
