import { useState } from "react";

import { useElementWidth } from "~/public/hooks/use-element-width";
import { formatCompactYen, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

import { Tooltip, axisTextClass, valueTextClass } from "./chart-frame";
import { barPath, groupLabelIndices, labelStep, linearScale, niceTicks } from "./scale";

export interface BarSeries {
  readonly key: string;
  readonly label: string;
  readonly color: string;
}

export interface BarDatum {
  readonly key: string;
  /** 軸のラベル */
  readonly label: string;
  /** 軸のラベルの下に添えるグループ名（年など）。変わり目にだけ表示する */
  readonly group?: string;
  /** ツールチップの見出し */
  readonly title?: string;
  /** null は未入力（棒を描かず、基線に短い印を付ける）。キーが無ければ対象外（未来の日など）で何も描かない */
  readonly values: Readonly<Record<string, number | null | undefined>>;
}

const MARGIN = { top: 18, right: 8, bottom: 22, left: 46 };
/** 横軸の下に年などのグループ名を添えるときに足す余白 */
const GROUP_ROW = 14;
const MAX_BAR = 24;
const GAP = 2;

/**
 * 縦棒グラフ。複数系列は横に並べる（積み上げない）。
 * - 未入力（null）は 0 円と区別し、基線に短い横線を引く
 * - 負の値は基線の下に伸び、negativeColor で塗る
 * - 直接ラベルは labelKeys の棒（既定: 最大値）にだけ付ける
 */
export function BarChart({
  series,
  data,
  height = 200,
  ariaLabel,
  formatValue = formatYen,
  formatAxis = formatCompactYen,
  negativeColor,
  labelKeys,
  fixedWidth,
}: {
  series: readonly BarSeries[];
  data: readonly BarDatum[];
  height?: number;
  ariaLabel: string;
  formatValue?: (value: number) => string;
  formatAxis?: (value: number) => string;
  negativeColor?: string;
  labelKeys?: readonly string[];
  /** 印刷用など、幅を固定するとき */
  fixedWidth?: number;
}) {
  const [ref, measured] = useElementWidth<HTMLDivElement>(fixedWidth ?? 600);
  const width = fixedWidth ?? measured;
  const [active, setActive] = useState<number | null>(null);

  const numbers = data.flatMap((d) =>
    series.flatMap((s) => {
      const v = d.values[s.key];
      return typeof v === "number" ? [v] : [];
    }),
  );
  const ticks = niceTicks(Math.min(0, ...numbers), Math.max(0, ...numbers));
  const plotW = Math.max(width - MARGIN.left - MARGIN.right, 10);
  const hasGroups = data.some((d) => d.group !== undefined);
  const plotH = height - MARGIN.top - MARGIN.bottom - (hasGroups ? GROUP_ROW : 0);
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [MARGIN.top + plotH, MARGIN.top]);
  const band = plotW / Math.max(data.length, 1);
  const barW = Math.max(
    2,
    Math.min(MAX_BAR, (band * 0.72 - GAP * (series.length - 1)) / series.length),
  );
  const groupW = barW * series.length + GAP * (series.length - 1);
  const step = labelStep(data.length, plotW);
  const shownGroups = groupLabelIndices(
    data.map((d) => d.group),
    new Set(data.map((_, i) => i).filter((i) => i % step === 0)),
  );
  const baseline = y(0);

  const defaultLabelKey = (() => {
    const first = series[0];
    if (!first || series.length > 1) return null;
    let best: { key: string; value: number } | null = null;
    for (const d of data) {
      const v = d.values[first.key];
      if (v !== null && v !== undefined && v > 0 && (best === null || v > best.value)) {
        best = { key: d.key, value: v };
      }
    }
    return best?.key ?? null;
  })();
  const labelled = new Set(labelKeys ?? (defaultLabelKey ? [defaultLabelKey] : []));

  const activeDatum = active !== null ? data[active] : undefined;

  return (
    <div ref={ref} className={css({ position: "relative", w: "100%" })}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        // 幅を測る前（SSR 直後）は仮の幅で描くため、親より広ければ縮小して横スクロールを出さない
        style={{ maxWidth: "100%", height: "auto" }}
        role="img"
        aria-label={ariaLabel}
        className={css({ display: "block", overflow: "visible" })}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={MARGIN.left + plotW}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === 0 ? "var(--chart-axis)" : "var(--chart-grid)"}
              strokeWidth={1}
            />
            <text
              x={MARGIN.left - 6}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              className={axisTextClass}
            >
              {formatAxis(tick)}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const x0 = MARGIN.left + band * i + (band - groupW) / 2;
          return (
            <g key={d.key}>
              {active === i && (
                <rect
                  x={MARGIN.left + band * i}
                  y={MARGIN.top}
                  width={band}
                  height={plotH}
                  fill="var(--chart-grid)"
                  opacity={0.5}
                />
              )}
              {series.map((s, j) => {
                const value = d.values[s.key];
                const x = x0 + j * (barW + GAP);
                if (value === undefined) return null;
                if (value === null) {
                  return (
                    <line
                      key={s.key}
                      x1={x}
                      x2={x + barW}
                      y1={baseline}
                      y2={baseline}
                      stroke="var(--chart-axis)"
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.8}
                    />
                  );
                }
                const fill = value < 0 && negativeColor ? negativeColor : s.color;
                return <path key={s.key} d={barPath(x, barW, baseline, y(value))} fill={fill} />;
              })}
              {labelled.has(d.key) &&
                series.map((s, j) => {
                  const value = d.values[s.key];
                  if (value === null || value === undefined) return null;
                  const x = x0 + j * (barW + GAP) + barW / 2;
                  const yy = value >= 0 ? y(value) - 5 : y(value) + 12;
                  return (
                    <text key={s.key} x={x} y={yy} textAnchor="middle" className={valueTextClass}>
                      {formatAxis(value)}
                    </text>
                  );
                })}
              {i % step === 0 && (
                <text
                  x={MARGIN.left + band * i + band / 2}
                  y={height - 6 - (hasGroups ? GROUP_ROW : 0)}
                  textAnchor="middle"
                  className={axisTextClass}
                >
                  {d.label}
                </text>
              )}
              {shownGroups.has(i) && (
                <text
                  x={MARGIN.left + band * i + band / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className={axisTextClass}
                >
                  {d.group}
                </text>
              )}
              <rect
                x={MARGIN.left + band * i}
                y={MARGIN.top}
                width={band}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              />
            </g>
          );
        })}
      </svg>
      {activeDatum && active !== null && (
        <Tooltip x={MARGIN.left + band * active + band / 2} y={MARGIN.top} width={width}>
          <div className={css({ fontWeight: "bold" })}>
            {activeDatum.title ?? activeDatum.label}
          </div>
          {series.map((s) => {
            const value = activeDatum.values[s.key];
            return (
              <div key={s.key}>
                {series.length > 1 && `${s.label}: `}
                {value === undefined ? "—" : value === null ? "未入力" : formatValue(value)}
              </div>
            );
          })}
        </Tooltip>
      )}
    </div>
  );
}
