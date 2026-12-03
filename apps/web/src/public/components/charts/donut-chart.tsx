import { formatPercent, formatYen } from "~/public/lib/format";
import { css } from "~/styled-system/css";

export interface DonutItem {
  readonly key: string;
  readonly label: string;
  readonly value: number;
  readonly color: string;
}

/** カテゴリの色。上位から順に固定の順番で割り当て、8番目以降は「その他」にまとめる */
export const CATEGORY_COLORS = [
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
  "var(--series-7)",
] as const;

/**
 * 金額の多い順に並べ、上位 maxSlices-1 件以外を「その他のカテゴリ」にまとめる。
 * 0円のカテゴリは描かない。
 */
export function toDonutItems(
  entries: readonly { key: string; label: string; value: number }[],
  maxSlices = CATEGORY_COLORS.length,
): DonutItem[] {
  const positive = entries.filter((e) => e.value > 0).toSorted((a, b) => b.value - a.value);
  const head =
    positive.length > maxSlices ? positive.slice(0, maxSlices - 1) : positive.slice(0, maxSlices);
  const rest = positive.slice(head.length);
  const items: DonutItem[] = head.map((e, i) => ({ ...e, color: CATEGORY_COLORS[i]! }));
  if (rest.length > 0) {
    items.push({
      key: "__rest",
      label: `ほか${rest.length}カテゴリ`,
      value: rest.reduce((t, e) => t + e.value, 0),
      color: "var(--series-muted)",
    });
  }
  return items;
}

function arcPath(cx: number, cy: number, r: number, inner: number, start: number, end: number) {
  const large = end - start > Math.PI ? 1 : 0;
  const p = (radius: number, angle: number) =>
    `${cx + radius * Math.sin(angle)},${cy - radius * Math.cos(angle)}`;
  return `M${p(r, start)}A${r},${r} 0 ${large} 1 ${p(r, end)}L${p(inner, end)}A${inner},${inner} 0 ${large} 0 ${p(inner, start)}Z`;
}

/** ドーナツグラフ。各区切りの間に面の色の 2px の隙間を入れる */
export function DonutChart({
  items,
  size = 168,
  centerLabel,
  centerValue,
  ariaLabel,
}: {
  items: readonly DonutItem[];
  size?: number;
  centerLabel: string;
  centerValue: string;
  ariaLabel: string;
}) {
  const total = items.reduce((t, i) => t + i.value, 0);
  const r = size / 2;
  const inner = r * 0.62;
  let angle = 0;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ariaLabel}
      className={css({ display: "block", flexShrink: 0 })}
    >
      {total === 0 ? (
        <circle
          cx={r}
          cy={r}
          r={(r + inner) / 2}
          fill="none"
          stroke="var(--chart-grid)"
          strokeWidth={r - inner}
        />
      ) : items.length === 1 ? (
        <circle
          cx={r}
          cy={r}
          r={(r + inner) / 2}
          fill="none"
          stroke={items[0]!.color}
          strokeWidth={r - inner}
        />
      ) : (
        items.map((item) => {
          const start = angle;
          angle += (item.value / total) * Math.PI * 2;
          return (
            <path
              key={item.key}
              d={arcPath(r, r, r, inner, start, angle)}
              fill={item.color}
              stroke="var(--chart-surface)"
              strokeWidth={2}
            />
          );
        })
      )}
      <text
        x={r}
        y={r - 8}
        textAnchor="middle"
        className={css({ fontSize: "11px", fill: "text.tertiary" })}
      >
        {centerLabel}
      </text>
      <text
        x={r}
        y={r + 12}
        textAnchor="middle"
        className={css({ fontSize: "15px", fontWeight: "bold", fill: "text.primary" })}
      >
        {centerValue}
      </text>
    </svg>
  );
}

/** ドーナツの凡例。名前・金額・割合を並べ、色だけに頼らない */
export function DonutLegend({ items, dense }: { items: readonly DonutItem[]; dense?: boolean }) {
  const total = items.reduce((t, i) => t + i.value, 0);
  return (
    <ul
      className={css({
        listStyle: "none",
        display: "flex",
        flexDirection: "column",
        gap: dense ? "0.5" : "1.5",
        minW: "0",
        flex: "1",
      })}
    >
      {items.map((item) => (
        <li
          key={item.key}
          className={css({
            display: "grid",
            gridTemplateColumns: "10px 1fr auto auto",
            alignItems: "center",
            columnGap: "2",
            fontSize: dense ? "xs" : "sm",
            fontVariantNumeric: "tabular-nums",
          })}
        >
          <span
            aria-hidden="true"
            style={{ background: item.color }}
            className={css({ w: "10px", h: "10px", borderRadius: "2px" })}
          />
          <span
            className={css({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}
          >
            {item.label}
          </span>
          <span className={css({ textAlign: "right" })}>{formatYen(item.value)}</span>
          <span className={css({ textAlign: "right", color: "text.tertiary", minW: "44px" })}>
            {total > 0 ? formatPercent(item.value / total) : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}
