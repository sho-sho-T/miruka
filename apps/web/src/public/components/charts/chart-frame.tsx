import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

export interface LegendItem {
  readonly label: string;
  readonly color: string;
  readonly shape?: "square" | "line";
}

export interface ChartTable {
  readonly caption: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly ReactNode[])[];
}

export function Legend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul
      className={css({
        display: "flex",
        flexWrap: "wrap",
        columnGap: "3",
        rowGap: "1",
        fontSize: "xs",
        color: "text.secondary",
        listStyle: "none",
      })}
    >
      {items.map((item) => (
        <li
          key={item.label}
          className={css({ display: "inline-flex", alignItems: "center", gap: "1.5" })}
        >
          <span
            aria-hidden="true"
            style={{ background: item.color }}
            className={css(
              item.shape === "line"
                ? { w: "14px", h: "2px", borderRadius: "full" }
                : { w: "10px", h: "10px", borderRadius: "2px" },
            )}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** グラフの数値を表でも確認できるようにする（アクセシビリティ・数値の確認用） */
export function DataTable({ table }: { table: ChartTable }) {
  return (
    <div className={css({ overflowX: "auto", mt: "2" })}>
      <table
        className={css({
          w: "100%",
          fontSize: "sm",
          borderCollapse: "collapse",
          fontVariantNumeric: "tabular-nums",
          "& th, & td": {
            py: "1.5",
            px: "2",
            borderBottom: "1px solid token(colors.border.subtle)",
            textAlign: "right",
            whiteSpace: "nowrap",
          },
          "& th:first-child, & td:first-child": { textAlign: "left" },
          "& th": { color: "text.tertiary", fontWeight: "bold", fontSize: "xs" },
        })}
      >
        <caption className={css({ srOnly: true })}>{table.caption}</caption>
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChartFrame({
  title,
  subtitle,
  legend,
  table,
  action,
  children,
  className,
  hideHeader,
}: {
  title: string;
  /** カードの見出しと重なるとき、見出しを画面には出さない（読み上げには残す） */
  hideHeader?: boolean;
  subtitle?: ReactNode;
  legend?: readonly LegendItem[];
  table?: ChartTable;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cx(
        css({ display: "flex", flexDirection: "column", gap: "2", minW: "0" }),
        className,
      )}
    >
      <figcaption
        className={
          hideHeader
            ? css({ srOnly: true })
            : css({ display: "flex", alignItems: "flex-start", gap: "2", flexWrap: "wrap" })
        }
      >
        <div className={css({ flex: "1 1 220px", minW: "0" })}>
          <h3 className={css({ fontSize: "sm", fontWeight: "bold", color: "text.primary" })}>
            {title}
          </h3>
          {subtitle && (
            <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "0.5" })}>{subtitle}</p>
          )}
        </div>
        {action}
      </figcaption>
      {legend && legend.length > 1 && <Legend items={legend} />}
      {children}
      {table && (
        <details className={cx("no-print", css({ fontSize: "xs", color: "text.secondary" }))}>
          <summary
            className={css({
              cursor: "pointer",
              minH: "36px",
              display: "inline-flex",
              alignItems: "center",
              color: "text.link",
              fontWeight: "bold",
            })}
          >
            数字を表で見る
          </summary>
          <DataTable table={table} />
        </details>
      )}
    </figure>
  );
}

/** グラフ上のツールチップ */
export function Tooltip({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: ReactNode;
}) {
  const left = Math.min(Math.max(x, 70), Math.max(width - 70, 70));
  return (
    <div
      role="presentation"
      style={{ left, top: y }}
      className={css({
        position: "absolute",
        transform: "translate(-50%, -100%)",
        mt: "-2",
        px: "2.5",
        py: "1.5",
        borderRadius: "sm",
        bg: "bg.inverse",
        color: "text.inverse",
        fontSize: "xs",
        lineHeight: "1.5",
        whiteSpace: "nowrap",
        pointerEvents: "none",
        boxShadow: "3",
        zIndex: 10,
        fontVariantNumeric: "tabular-nums",
      })}
    >
      {children}
    </div>
  );
}

export const axisTextClass = css({
  fontSize: "10px",
  fill: "text.tertiary",
  fontVariantNumeric: "tabular-nums",
});
export const valueTextClass = css({
  fontSize: "11px",
  fontWeight: "bold",
  fill: "text.secondary",
  fontVariantNumeric: "tabular-nums",
});
