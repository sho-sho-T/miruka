import {
  formatYearMonthJa,
  type MonthlyReviewIndexItemDto,
  type ReviewFactsDto,
  type ReviewTopic,
} from "@contracts/household-public";
import type { ReactNode } from "react";

import { Legend } from "~/public/components/charts/chart-frame";
import { formatCompactYen, formatDateShort, formatMonthOnly, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

/**
 * AI レビューに添える小さな図。
 *
 * 数字はすべて、レビューと一緒に保存した事実（ReviewFactsDto）からアプリが描く。AI には描かせない（DESIGN.md 8.1）。
 * 増えた・減ったを良し悪しの色（赤・緑）で塗らない。色が示すのは「何の数字か」だけ。
 */

/** ふだんの支出（支出の色） */
const EVERYDAY = "var(--series-2)";
/** この月ならではの支出 */
const OCCASIONAL = "var(--series-3)";
/** 共通資産の合計（資産のグラフと同じ色） */
const ASSETS = "var(--series-7)";
/** 比べる相手（いつもの月・ほかの月・ほかの日） */
const MUTED = "var(--series-muted)";

export const SPLIT_LEGEND = [
  { label: "ふだん", color: EVERYDAY },
  { label: "この月ならでは", color: OCCASIONAL },
] as const;

export const COMPARE_LEGEND = [
  { label: "この月", color: EVERYDAY },
  { label: "いつもの月", color: MUTED },
] as const;

const captionClass = css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.6" });
const valueClass = css({
  fontSize: "xs",
  color: "text.secondary",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
});

function percentOf(value: number, max: number): number {
  return max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
}

/** 横棒。データ側の端だけ角を丸める */
function Bar({
  value,
  max,
  color,
  height = 10,
}: {
  value: number;
  max: number;
  color: string;
  height?: number;
}) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: `${percentOf(value, max)}%`,
        height,
        background: color,
        minWidth: value > 0 ? 2 : 0,
      }}
      className={css({ display: "block", borderRadius: "0 4px 4px 0" })}
    />
  );
}

interface BarRowData {
  readonly label: string;
  readonly value: number;
  readonly color: string;
}

/** ラベル・横棒・金額を並べた行の集まり（同じ目盛りで比べる） */
function BarRows({ rows }: { rows: readonly BarRowData[] }) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  return (
    <dl
      className={css({
        display: "grid",
        gridTemplateColumns: "auto minmax(40px, 1fr) auto",
        columnGap: "2",
        rowGap: "1.5",
        alignItems: "center",
      })}
    >
      {rows.map((row) => (
        <div key={row.label} className={css({ display: "contents" })}>
          <dt className={captionClass}>{row.label}</dt>
          <dd aria-hidden="true">
            <Bar value={row.value} max={max} color={row.color} />
          </dd>
          <dd className={valueClass}>{formatYen(row.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function FigureBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure
      aria-label={label}
      className={css({
        mt: "2.5",
        p: "3",
        borderRadius: "md",
        border: "1px solid",
        borderColor: "border.subtle",
        display: "flex",
        flexDirection: "column",
        gap: "2",
        minW: "0",
      })}
    >
      {children}
    </figure>
  );
}

// ---------------------------------------------------------------------------
// 見出しの下の「ひと目」の帯
// ---------------------------------------------------------------------------

export interface GlanceStat {
  readonly label: string;
  readonly value: string;
  readonly hint?: string;
}

/**
 * レビューの見出しの下に置く帯。ふだん / この月ならではの内訳を1本の棒で見せ、要点の数字を添える。
 * 棒の2色はどちらもカテゴリ別の支出で、目印（いつもの月のふだん）も同じカテゴリの合計なので、同じ目盛りで比べられる
 */
export function ReviewGlance({
  facts,
  stats,
}: {
  facts: ReviewFactsDto;
  stats: readonly GlanceStat[];
}) {
  const s = facts.spending;
  const total = s ? s.everydayTotal + s.occasionalTotal : 0;
  const showSplit = s !== null && total > 0;
  if (!showSplit && stats.length === 0) return null;
  const typical = s?.everydayTypical ?? null;
  const max = Math.max(total, typical ?? 0);
  return (
    <div
      data-testid="review-glance"
      className={css({
        p: "4",
        borderRadius: "lg",
        border: "1px solid",
        borderColor: "border.subtle",
        display: "flex",
        flexDirection: "column",
        gap: "3",
      })}
    >
      {showSplit && s && (
        <figure
          aria-label={`カテゴリ別の支出の内訳。ふだん ${formatYen(s.everydayTotal)}、この月ならでは ${formatYen(s.occasionalTotal)}`}
          className={css({ display: "flex", flexDirection: "column", gap: "2" })}
        >
          <figcaption className={captionClass}>支出の内訳（カテゴリ別の記録から）</figcaption>
          <div className={css({ position: "relative", py: "1" })}>
            <div
              style={{ width: `${percentOf(total, max)}%` }}
              className={css({ display: "flex", gap: "2px", h: "16px" })}
            >
              {s.everydayTotal > 0 && (
                <span
                  title={`ふだん ${formatYen(s.everydayTotal)}`}
                  style={{ flexGrow: s.everydayTotal, background: EVERYDAY }}
                  className={css({
                    flexBasis: "0",
                    minW: "2px",
                    borderRadius: s.occasionalTotal > 0 ? "0" : "0 4px 4px 0",
                  })}
                />
              )}
              {s.occasionalTotal > 0 && (
                <span
                  title={`この月ならでは ${formatYen(s.occasionalTotal)}`}
                  style={{ flexGrow: s.occasionalTotal, background: OCCASIONAL }}
                  className={css({ flexBasis: "0", minW: "2px", borderRadius: "0 4px 4px 0" })}
                />
              )}
            </div>
            {typical !== null && typical > 0 && (
              <span
                aria-hidden="true"
                title={`いつもの月のふだん ${formatYen(typical)}`}
                style={{ left: `${percentOf(typical, max)}%` }}
                className={css({
                  position: "absolute",
                  top: "0",
                  bottom: "0",
                  w: "2px",
                  ml: "-1px",
                  bg: "text.primary",
                  borderRadius: "full",
                })}
              />
            )}
          </div>
          <ul
            className={css({
              listStyle: "none",
              display: "flex",
              flexWrap: "wrap",
              columnGap: "4",
              rowGap: "1",
              fontSize: "xs",
              color: "text.secondary",
              lineHeight: "1.6",
            })}
          >
            <SplitLegendItem color={EVERYDAY} label="ふだん" value={s.everydayTotal} />
            <SplitLegendItem
              color={OCCASIONAL}
              label="この月ならでは"
              value={s.occasionalTotal}
              note={s.occasionalCategoryNames.join("・") || undefined}
            />
            {typical !== null && typical > 0 && (
              <li className={css({ display: "inline-flex", alignItems: "center", gap: "1.5" })}>
                <span
                  aria-hidden="true"
                  className={css({ w: "2px", h: "12px", bg: "text.primary", borderRadius: "full" })}
                />
                いつもの月のふだん
                <span className={css({ fontVariantNumeric: "tabular-nums" })}>
                  {formatYen(typical)}
                </span>
              </li>
            )}
          </ul>
        </figure>
      )}
      {stats.length > 0 && (
        <dl
          className={css({
            display: "grid",
            gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" },
            columnGap: "4",
            rowGap: "2",
            borderTop: showSplit ? "1px solid" : undefined,
            borderColor: "border.subtle",
            pt: showSplit ? "3" : "0",
          })}
        >
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className={captionClass}>{stat.label}</dt>
              <dd
                className={css({
                  fontSize: "lg",
                  fontWeight: "bold",
                  lineHeight: "1.4",
                  fontVariantNumeric: "tabular-nums",
                })}
              >
                {stat.value}
              </dd>
              {stat.hint && <dd className={captionClass}>{stat.hint}</dd>}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function SplitLegendItem({
  color,
  label,
  value,
  note,
}: {
  color: string;
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <li className={css({ display: "inline-flex", alignItems: "center", gap: "1.5", minW: "0" })}>
      <span
        aria-hidden="true"
        style={{ background: color }}
        className={css({ w: "10px", h: "10px", borderRadius: "2px", flexShrink: 0 })}
      />
      <span>
        {label}{" "}
        <span
          className={css({
            fontWeight: "bold",
            color: "text.primary",
            fontVariantNumeric: "tabular-nums",
          })}
        >
          {formatYen(value)}
        </span>
        {note && <span className={css({ color: "text.tertiary" })}>（{note}）</span>}
      </span>
    </li>
  );
}

// ---------------------------------------------------------------------------
// 「気づいたこと」に添える図（話題ごと）
// ---------------------------------------------------------------------------

const COLUMNS_HEIGHT = 48;

interface Column {
  readonly key: string;
  readonly title: string;
  /** null は未入力（棒を描かず、基線に短い印を付ける） */
  readonly value: number | null;
  readonly highlighted: boolean;
}

/** 小さな縦棒の並び。強調する棒だけ色を付け、ほかは灰色にする */
function MiniColumns({
  columns,
  color,
  reference,
}: {
  columns: readonly Column[];
  color: string;
  /** 目安の横線（いつもの月など） */
  reference?: number | null;
}) {
  const max = Math.max(...columns.map((c) => c.value ?? 0), reference ?? 0);
  return (
    <div aria-hidden="true" className={css({ position: "relative" })}>
      <div
        style={{ height: COLUMNS_HEIGHT }}
        className={css({
          display: "flex",
          alignItems: "flex-end",
          gap: "2px",
          borderBottom: "1px solid var(--chart-axis)",
        })}
      >
        {columns.map((column) => (
          <span
            key={column.key}
            title={column.title}
            className={css({
              flex: "1 1 0",
              minW: "0",
              h: "100%",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
            })}
          >
            <span
              style={
                column.value === null
                  ? { height: 2, background: MUTED, width: "50%" }
                  : {
                      height: `${percentOf(column.value, max)}%`,
                      minHeight: column.value > 0 ? 2 : 0,
                      background: column.highlighted ? color : MUTED,
                    }
              }
              className={css({
                display: "block",
                w: "100%",
                maxW: "20px",
                borderRadius: "2px 2px 0 0",
              })}
            />
          </span>
        ))}
      </div>
      {reference !== null && reference !== undefined && reference > 0 && (
        <span
          style={{ bottom: `${percentOf(reference, max)}%` }}
          className={css({
            position: "absolute",
            left: "0",
            right: "0",
            borderTop: "1px dashed",
            borderColor: "text.tertiary",
          })}
        />
      )}
    </div>
  );
}

function EndLabels({ left, center, right }: { left: string; center?: string; right: string }) {
  return (
    <div
      aria-hidden="true"
      className={css({
        display: "flex",
        justifyContent: "space-between",
        fontSize: "10px",
        color: "text.tertiary",
        fontVariantNumeric: "tabular-nums",
        mt: "-1",
      })}
    >
      <span>{left}</span>
      {center && <span>{center}</span>}
      <span>{right}</span>
    </div>
  );
}

/** ふだんの生活費: この月と、いつもの月 */
function EverydayFigure({ facts }: { facts: ReviewFactsDto }) {
  const s = facts.spending;
  if (!s || s.everydayTypical === null) return null;
  return (
    <FigureBox
      label={`ふだんの支出。この月 ${formatYen(s.everydayTotal)}、いつもの月 ${formatYen(s.everydayTypical)}`}
    >
      <figcaption className={captionClass}>ふだんの支出</figcaption>
      <BarRows
        rows={[
          { label: "この月", value: s.everydayTotal, color: EVERYDAY },
          { label: "いつもの月", value: s.everydayTypical, color: MUTED },
        ]}
      />
    </FigureBox>
  );
}

const SPECIAL_MAX_ROWS = 4;

/** この月ならでは: 該当するカテゴリの金額 */
function SpecialFigure({ facts }: { facts: ReviewFactsDto }) {
  const rows = facts.categories
    .filter((c) => c.kind === "occasional" && c.amount !== null && c.amount > 0)
    .toSorted((a, b) => (b.amount ?? 0) - (a.amount ?? 0))
    .slice(0, SPECIAL_MAX_ROWS)
    .map((c) => ({ label: c.name, value: c.amount ?? 0, color: OCCASIONAL }));
  if (rows.length === 0) return null;
  return (
    <FigureBox
      label={`この月ならではの支出。${rows.map((r) => `${r.label} ${formatYen(r.value)}`).join("、")}`}
    >
      <figcaption className={captionClass}>この月ならではの支出</figcaption>
      <BarRows rows={rows} />
    </FigureBox>
  );
}

const MIN_POINTS = 3;

/** 数か月の流れ: 月ごとの支出。この月だけ色を付ける */
function TrendFigure({ facts }: { facts: ReviewFactsDto }) {
  const current = facts.totals.expense;
  const months = [...facts.history.months, { month: facts.month, expense: current }];
  if (current === null || months.filter((m) => m.expense !== null).length < MIN_POINTS) return null;
  const typical = facts.history.typicalExpense;
  return (
    <FigureBox
      label={`月ごとの支出。この月 ${formatYen(current)}${typical !== null ? `、いつもの月 ${formatYen(typical)}` : ""}`}
    >
      <figcaption className={captionClass}>
        月ごとの支出 ・ この月 {formatYen(current)}
        {typical !== null && ` ・ 点線はいつもの月 ${formatYen(typical)}`}
      </figcaption>
      <MiniColumns
        color={EVERYDAY}
        reference={typical}
        columns={months.map((m) => ({
          key: m.month,
          title: `${formatYearMonthJa(m.month)} ${m.expense === null ? "未入力" : formatYen(m.expense)}`,
          value: m.expense,
          highlighted: m.month === facts.month,
        }))}
      />
      <EndLabels left={formatYearMonthJa(months[0]!.month)} right={formatMonthOnly(facts.month)} />
    </FigureBox>
  );
}

const LINE_HEIGHT = 48;
const LINE_PAD = 6;

/** 共通資産: 月末の合計の流れ（線） */
function AssetsFigure({ facts }: { facts: ReviewFactsDto }) {
  const months = [
    ...facts.history.months.map((m) => ({ month: m.month, total: m.assetsTotal })),
    { month: facts.month, total: facts.assets.monthEndTotal },
  ];
  const points = months.flatMap((m, index) =>
    m.total === null ? [] : [{ month: m.month, total: m.total, index }],
  );
  if (points.length < MIN_POINTS) return null;
  const first = points[0]!;
  const last = points.at(-1)!;
  const min = Math.min(...points.map((p) => p.total));
  const max = Math.max(...points.map((p) => p.total));
  const span = Math.max(months.length - 1, 1);
  const x = (index: number) => (index / span) * 100;
  const y = (total: number) =>
    max === min
      ? LINE_HEIGHT / 2
      : LINE_PAD + (1 - (total - min) / (max - min)) * (LINE_HEIGHT - LINE_PAD * 2);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.index)},${y(p.total)}`).join("");
  return (
    <FigureBox
      label={`共通資産（月末の合計）。${formatYearMonthJa(first.month)} ${formatYen(first.total)} から ${formatYearMonthJa(last.month)} ${formatYen(last.total)}`}
    >
      <figcaption className={captionClass}>共通資産（月末の合計）の流れ</figcaption>
      <div aria-hidden="true" className={css({ position: "relative", mx: "1" })}>
        <svg
          viewBox={`0 0 100 ${LINE_HEIGHT}`}
          preserveAspectRatio="none"
          width="100%"
          height={LINE_HEIGHT}
          className={css({ display: "block", overflow: "visible" })}
        >
          <path
            d={path}
            fill="none"
            stroke={ASSETS}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          title={`${formatYearMonthJa(last.month)} ${formatYen(last.total)}`}
          style={{ left: `${x(last.index)}%`, top: y(last.total), background: ASSETS }}
          className={css({
            position: "absolute",
            w: "10px",
            h: "10px",
            borderRadius: "full",
            transform: "translate(-50%, -50%)",
            boxShadow: "0 0 0 2px token(colors.bg.surface)",
          })}
        />
      </div>
      <EndLabels
        left={`${formatYearMonthJa(first.month)} ${formatCompactYen(first.total)}`}
        right={`${formatMonthOnly(last.month)} ${formatCompactYen(last.total)}`}
      />
    </FigureBox>
  );
}

/** 日々の使い方: 日ごとの支出。大きかった日だけ色を付ける。日別の記録を持たない古いレビューは週末と平日を比べる */
function RhythmFigure({ facts }: { facts: ReviewFactsDto }) {
  const d = facts.daily;
  if (!d) return null;
  if (d.days && d.days.length > 0) {
    const amountOf = new Map(d.days.map((day) => [day.date, day.amount]));
    const top = new Set(d.topDays.map((day) => day.date));
    const lastDay = facts.completeness.daysInMonth;
    const dates = Array.from(
      { length: lastDay },
      (_, i) => `${facts.month}-${String(i + 1).padStart(2, "0")}`,
    );
    return (
      <FigureBox
        label={`日ごとの支出。大きかった日: ${d.topDays.map((day) => `${formatDateShort(day.date)} ${formatYen(day.amount)}`).join("、")}`}
      >
        <figcaption className={captionClass}>
          日ごとの支出
          {d.topDays.length > 0 &&
            ` ・ 色のついた棒は大きかった日（${d.topDays.map((day) => formatDateShort(day.date)).join("・")}）`}
        </figcaption>
        <MiniColumns
          color={EVERYDAY}
          columns={dates.map((date) => {
            const amount = amountOf.get(date) ?? null;
            return {
              key: date,
              title: `${formatDateShort(date)} ${amount === null ? "未入力" : formatYen(amount)}`,
              value: amount,
              highlighted: top.has(date),
            };
          })}
        />
        <EndLabels left="1日" center="15日" right={`${lastDay}日`} />
      </FigureBox>
    );
  }
  if (d.weekend.days === 0 || d.weekday.days === 0) return null;
  return (
    <FigureBox
      label={`1日あたりの支出。週末 ${formatYen(d.weekend.averagePerDay)}、平日 ${formatYen(d.weekday.averagePerDay)}`}
    >
      <figcaption className={captionClass}>1日あたりの支出</figcaption>
      <BarRows
        rows={[
          { label: "週末", value: d.weekend.averagePerDay, color: EVERYDAY },
          { label: "平日", value: d.weekday.averagePerDay, color: MUTED },
        ]}
      />
    </FigureBox>
  );
}

/** 「気づいたこと」1件に添える図。話題に合う数字が事実に無ければ何も出さない */
export function ObservationFigure({ topic, facts }: { topic: ReviewTopic; facts: ReviewFactsDto }) {
  switch (topic) {
    case "everyday":
      return <EverydayFigure facts={facts} />;
    case "special":
      return <SpecialFigure facts={facts} />;
    case "trend":
      return <TrendFigure facts={facts} />;
    case "assets":
      return <AssetsFigure facts={facts} />;
    case "rhythm":
      return <RhythmFigure facts={facts} />;
  }
}

// ---------------------------------------------------------------------------
// 「元にした数字」の表: この月といつもの月
// ---------------------------------------------------------------------------

/** カテゴリ1行ぶんの、この月（上）といつもの月（下）の棒。max は表全体で共通にする */
export function CompareBars({
  amount,
  typical,
  max,
}: {
  amount: number;
  typical: number | null;
  max: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        mt: "1",
        minW: "48px",
      })}
    >
      <Bar value={amount} max={max} color={EVERYDAY} height={5} />
      {typical !== null && <Bar value={typical} max={max} color={MUTED} height={5} />}
    </span>
  );
}

// ---------------------------------------------------------------------------
// 過去のレビューの一覧: 月ごとの支出
// ---------------------------------------------------------------------------

/** 一覧の図に使う金額。ふだん / ならではに分けられた月はその合計、分けられなかった月は支出の合計 */
export function historyAmount(item: MonthlyReviewIndexItemDto): number | null {
  if (item.everydayTotal !== null && item.occasionalTotal !== null) {
    return item.everydayTotal + item.occasionalTotal;
  }
  return item.expense;
}

/** 一覧の1行に添える、支出の大きさの棒。max は一覧全体で共通にする */
export function HistoryBar({ item, max }: { item: MonthlyReviewIndexItemDto; max: number }) {
  const amount = historyAmount(item);
  if (amount === null || amount <= 0) return null;
  const split = item.everydayTotal !== null && item.occasionalTotal !== null;
  const everyday = split ? (item.everydayTotal ?? 0) : amount;
  const occasional = split ? (item.occasionalTotal ?? 0) : 0;
  return (
    <span className={css({ display: "flex", alignItems: "center", gap: "2", mt: "1" })}>
      <span aria-hidden="true" className={css({ flex: "1", minW: "0" })}>
        <span
          style={{ width: `${percentOf(amount, max)}%` }}
          className={css({ display: "flex", gap: "2px", h: "6px", minW: "4px" })}
        >
          {everyday > 0 && (
            <span
              style={{ flexGrow: everyday, background: EVERYDAY }}
              className={css({
                flexBasis: "0",
                minW: "2px",
                borderRadius: occasional > 0 ? "0" : "0 3px 3px 0",
              })}
            />
          )}
          {occasional > 0 && (
            <span
              style={{ flexGrow: occasional, background: OCCASIONAL }}
              className={css({ flexBasis: "0", minW: "2px", borderRadius: "0 3px 3px 0" })}
            />
          )}
        </span>
      </span>
      <span className={valueClass} style={{ lineHeight: 1 }}>
        <span className={css({ srOnly: true })}>支出 </span>
        {formatCompactYen(amount)}
      </span>
    </span>
  );
}

export function SplitLegend() {
  return <Legend items={SPLIT_LEGEND} />;
}

export function CompareLegend() {
  return <Legend items={COMPARE_LEGEND} />;
}
