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
import { useConfirm } from "~/public/components/ui/confirm";
import { Card, Pill } from "~/public/components/ui/household";
import { Segmented, chipButtonTonal } from "~/public/components/ui/primitives";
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
            { value: "input", label: "入力" },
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

/** 日別支出の保存。未入力に戻す日があるときだけ確認する */
export function useSaveDailyExpenses(month: string, drafts: ReturnType<typeof useAmountDrafts>) {
  const command = useHouseholdCommand();
  const confirm = useConfirm();
  const save = async (onSaved?: () => void) => {
    const deletions = drafts.changes.filter((c) => c.amount === null);
    if (
      deletions.length > 0 &&
      !(await confirm({
        title: `${deletions.length}日分を未入力に戻しますか？`,
        description: `${deletions.map((c) => formatDateShort(c.key)).join("、")} の金額を消します。支出が無かった日は、空欄ではなく 0 を入れてください。`,
        confirmLabel: "未入力に戻す",
        destructive: true,
      }))
    )
      return;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveDailyExpenses,
        month,
        entries: drafts.changes.map((c) => ({
          date: c.key,
          amount: c.amount,
          expectedVersion: c.expectedVersion,
        })),
      },
      {
        onSuccess: () => {
          drafts.reset();
          onSaved?.();
        },
      },
    );
  };
  return { save, saving: command.isPending };
}

function focusField(date: string) {
  const input = document.getElementById(`daily-${date}`) as HTMLInputElement | null;
  input?.focus();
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
  const { save, saving } = useSaveDailyExpenses(detail.month, drafts);
  const editable = dates.filter((date) => date <= detail.today);
  const futureCount = dates.length - editable.length;
  const total = editable.reduce((t, date) => t + (drafts.effectiveValue(date) ?? 0), 0);
  const blanks = editable.filter((date) => drafts.effectiveValue(date) === null);
  const entered = editable.length - blanks.length;
  const hasErrors = Object.keys(drafts.errors).length > 0;

  return (
    <Card
      title="日ごとの支出"
      className={css({ pb: "0" })}
      action={
        blanks.length > 0 && blanks.length < editable.length ? (
          <button type="button" className={chipButtonTonal} onClick={() => focusField(blanks[0]!)}>
            未入力の日へ（{blanks.length}日）
          </button>
        ) : undefined
      }
    >
      <p className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" })}>
        家計簿アプリの「その日の合計」を写します。支出が無かった日は 0 を入れてください。
      </p>
      <details
        className={css({ fontSize: "xs", color: "text.tertiary", mb: "2", lineHeight: "1.7" })}
      >
        <summary
          className={css({
            cursor: "pointer",
            minH: "32px",
            display: "inline-flex",
            alignItems: "center",
            color: "text.link",
            fontWeight: "bold",
          })}
        >
          まとめて入力するコツ
        </summary>
        <ul className={css({ pl: "4", listStyle: "disc", pb: "1" })}>
          <li>Enter で次の日、Shift + Enter で前の日へ移動します。</li>
          <li>表計算ソフトなどから複数行をコピーして貼り付けると、その日から順に入ります。</li>
          <li>空欄は「まだ入力していない日」として、0 円とは区別して扱います。</li>
        </ul>
      </details>
      <ol className={css({ listStyle: "none", display: "flex", flexDirection: "column" })}>
        {editable.map((date, index) => {
          const error = drafts.errors[date];
          const changed = date in drafts.drafts;
          const weekday = dayOfWeek(date);
          const isToday = date === detail.today;
          return (
            <li
              key={date}
              className={css({
                display: "grid",
                gridTemplateColumns: "minmax(88px, auto) minmax(0, 1fr)",
                alignItems: "center",
                gap: "2",
                py: "1",
                borderBottom: "1px solid token(colors.border.subtle)",
              })}
            >
              <label
                htmlFor={`daily-${date}`}
                className={css({
                  display: "flex",
                  alignItems: "center",
                  gap: "1.5",
                  fontSize: "sm",
                  fontWeight: weekday === 0 || weekday === 6 || isToday ? "bold" : "normal",
                  color: isToday ? "text.brand" : "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                  whiteSpace: "nowrap",
                })}
              >
                {formatDateShort(date)}
                {isToday && <Pill tone="success">きょう</Pill>}
              </label>
              <div>
                <AmountField
                  id={`daily-${date}`}
                  index={index}
                  group="daily"
                  value={drafts.textOf(date, amountToInput)}
                  invalid={!!error}
                  changed={changed}
                  describedBy={error ? `daily-${date}-error` : undefined}
                  onChange={(text) => drafts.setText(date, text)}
                  onPasteLines={(from, lines) => {
                    lines.forEach((line, offset) => {
                      const target = editable[from + offset];
                      if (target) drafts.setText(target, line);
                    });
                  }}
                  label={`${formatDateShort(date)}の支出`}
                />
                {error && (
                  <div
                    id={`daily-${date}-error`}
                    className={css({ fontSize: "xs", color: "error.text", mt: "0.5" })}
                  >
                    {error}
                  </div>
                )}
                {focusDate === date && <AutoFocus id={`daily-${date}`} />}
              </div>
            </li>
          );
        })}
      </ol>
      {futureCount > 0 && (
        <p className={css({ fontSize: "xs", color: "text.tertiary", py: "3" })}>
          {editable.length === 0
            ? "この月はまだ始まっていません。"
            : `このあとの${futureCount}日分は、その日になると入力できます。`}
        </p>
      )}
      <SaveBar
        dirty={drafts.dirty}
        changeCount={drafts.changes.length}
        hasErrors={hasErrors}
        saving={saving}
        onSave={() => void save()}
        onReset={drafts.reset}
        extra={
          blanks.length > 0 && detail.summary.isClosed ? (
            <button
              type="button"
              className={chipButtonTonal}
              onClick={() => blanks.forEach((date) => drafts.setText(date, "0"))}
            >
              未入力の日を0円にする
            </button>
          ) : undefined
        }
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
  const max = Math.max(1, ...values.map((v) => v.value ?? 0));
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
            bg: future ? "transparent" : cell.value === null ? "transparent" : "bg.muted",
            borderWidth: "1px",
            borderStyle: future || cell.value !== null ? "solid" : "dashed",
            borderColor: future || cell.value !== null ? "transparent" : "border.default",
            transitionProperty: "transform",
            transitionDuration: "fast",
            _active: onSelect && !future ? { transform: "scale(0.94)" } : {},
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
              style={heat(cell.value, max)}
              onClick={() => onSelect(cell.date)}
            >
              {content}
            </button>
          ) : (
            <div
              key={cell.date}
              role="gridcell"
              aria-label={ariaLabel}
              className={cellClass}
              style={future ? undefined : heat(cell.value, max)}
            >
              {content}
            </div>
          );
        })}
      </div>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "2" })}>
        色が濃い日ほど支出が多い日です。点線の「—」はまだ入力していない日で、押すと入力できます。
      </p>
    </div>
  );
}

/** 金額が大きい日ほど濃くする（最大でも文字が読める濃さまで） */
function heat(value: number | null, max: number) {
  if (value === null || value === 0) return undefined;
  const ratio = Math.sqrt(value / max);
  return {
    background: `color-mix(in srgb, var(--series-2) ${Math.round(8 + ratio * 30)}%, transparent)`,
  };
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
      title="日ごとの支出"
      subtitle={`${formatYearMonthJa(month)}・短い横線はまだ入力していない日`}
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
