import { useState } from "react";

import { useElementWidth } from "~/public/hooks/use-element-width";
import { formatCompactYen, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

import { Tooltip, axisTextClass, valueTextClass } from "./chart-frame";
import { axisLabelIndices, labelStep, linearScale, niceTicks } from "./scale";

export interface LineSeries {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  /** null は未登録（線を途切れさせる） */
  readonly values: readonly (number | null)[];
}

const MARGIN = { top: 16, right: 52, bottom: 22, left: 46 };

/**
 * 折れ線グラフ。未登録の期間で線を途切れさせ、0 円として描かない。
 * 最後の値に直接ラベルを付ける。
 */
export function LineChart({
  labels,
  titles,
  series,
  height = 200,
  ariaLabel,
  formatValue = formatYen,
  formatAxis = formatCompactYen,
  fixedWidth,
}: {
  labels: readonly string[];
  titles?: readonly string[];
  series: readonly LineSeries[];
  height?: number;
  ariaLabel: string;
  formatValue?: (value: number) => string;
  formatAxis?: (value: number) => string;
  fixedWidth?: number;
}) {
  const [ref, measured] = useElementWidth<HTMLDivElement>(fixedWidth ?? 600);
  const width = fixedWidth ?? measured;
  const [active, setActive] = useState<number | null>(null);

  const numbers = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const hasData = numbers.length > 0;
  const min = hasData ? Math.min(...numbers) : 0;
  const max = hasData ? Math.max(...numbers) : 1;
  const padding = (max - min) * 0.1 || Math.max(max * 0.1, 1);
  const ticks = niceTicks(Math.max(0, min - padding), max + padding);
  const plotW = Math.max(width - MARGIN.left - MARGIN.right, 10);
  const plotH = height - MARGIN.top - MARGIN.bottom;
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [MARGIN.top + plotH, MARGIN.top]);
  const count = labels.length;
  const x = (i: number) =>
    count <= 1 ? MARGIN.left + plotW / 2 : MARGIN.left + (plotW * i) / (count - 1);
  const shownLabels = axisLabelIndices(count, labelStep(count, plotW, 40));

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
              stroke="var(--chart-grid)"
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
        {labels.map((label, i) =>
          shownLabels.has(i) ? (
            <text key={label} x={x(i)} y={height - 6} textAnchor="middle" className={axisTextClass}>
              {label}
            </text>
          ) : null,
        )}
        {active !== null && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={MARGIN.top}
            y2={MARGIN.top + plotH}
            stroke="var(--chart-axis)"
            strokeWidth={1}
          />
        )}

        {series.map((s) => {
          // 未登録で途切れる区間ごとに線を引く
          const segments: { i: number; v: number }[][] = [];
          let current: { i: number; v: number }[] = [];
          s.values.forEach((v, i) => {
            if (v === null) {
              if (current.length) segments.push(current);
              current = [];
            } else {
              current.push({ i, v });
            }
          });
          if (current.length) segments.push(current);
          const lastIndex = s.values.findLastIndex((v) => v !== null);
          const last = lastIndex >= 0 ? s.values[lastIndex]! : null;
          return (
            <g key={s.key}>
              {segments.map((segment) =>
                segment.length === 1 ? (
                  <circle
                    key={segment[0]!.i}
                    cx={x(segment[0]!.i)}
                    cy={y(segment[0]!.v)}
                    r={4}
                    fill={s.color}
                    stroke="var(--chart-surface)"
                    strokeWidth={2}
                  />
                ) : (
                  <polyline
                    key={segment[0]!.i}
                    points={segment.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ),
              )}
              {last !== null && (
                <>
                  <circle
                    cx={x(lastIndex)}
                    cy={y(last)}
                    r={4}
                    fill={s.color}
                    stroke="var(--chart-surface)"
                    strokeWidth={2}
                  />
                  {series.length === 1 && (
                    <text x={x(lastIndex) + 8} y={y(last)} dy="0.32em" className={valueTextClass}>
                      {formatAxis(last)}
                    </text>
                  )}
                </>
              )}
              {active !== null && s.values[active] !== null && s.values[active] !== undefined && (
                <circle
                  cx={x(active)}
                  cy={y(s.values[active]!)}
                  r={4}
                  fill={s.color}
                  stroke="var(--chart-surface)"
                  strokeWidth={2}
                />
              )}
            </g>
          );
        })}

        {labels.map((label, i) => {
          const half = count <= 1 ? plotW / 2 : plotW / (count - 1) / 2;
          return (
            <rect
              key={label}
              x={x(i) - half}
              y={MARGIN.top}
              width={half * 2}
              height={plotH}
              fill="transparent"
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
            />
          );
        })}
        {!hasData && (
          <text
            x={MARGIN.left + plotW / 2}
            y={MARGIN.top + plotH / 2}
            textAnchor="middle"
            className={css({ fontSize: "sm", fill: "text.tertiary" })}
          >
            この期間の記録はありません
          </text>
        )}
      </svg>
      {active !== null && (
        <Tooltip x={x(active)} y={MARGIN.top} width={width}>
          <div className={css({ fontWeight: "bold" })}>{titles?.[active] ?? labels[active]}</div>
          {series.map((s) => {
            const value = s.values[active] ?? null;
            return (
              <div key={s.key}>
                {series.length > 1 && `${s.label}: `}
                {value === null ? "未登録" : formatValue(value)}
              </div>
            );
          })}
        </Tooltip>
      )}
    </div>
  );
}
