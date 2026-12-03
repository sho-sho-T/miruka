import type { EntryStatus } from "@contracts/household-public";
import {
  addMonths,
  currentYearMonth,
  formatYearMonthJa,
  monthRange,
} from "@contracts/household-public";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Info,
  PenLine,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { formatSignedYen, formatYen } from "~/public/lib/format";
import { RANGE_OPTIONS } from "~/public/lib/month";
import { css, cx } from "~/styled-system/css";

/** 金額。未入力（null）は「未入力」と表示し、0円と区別する */
export function Amount({
  value,
  signed,
  emptyLabel = "未入力",
  className,
}: {
  value: number | null | undefined;
  signed?: boolean;
  emptyLabel?: string;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return (
      <span className={cx(css({ color: "text.tertiary", fontWeight: "normal" }), className)}>
        {emptyLabel}
      </span>
    );
  }
  return (
    <span
      className={cx(
        css({
          fontVariantNumeric: "tabular-nums",
          color: signed && value < 0 ? "text.minus" : undefined,
        }),
        className,
      )}
    >
      {signed ? formatSignedYen(value) : formatYen(value)}
    </span>
  );
}

const statusConfig: Record<
  EntryStatus,
  { label: string; icon: LucideIcon; tone: "neutral" | "warning" | "success" }
> = {
  empty: { label: "これから", icon: CircleDashed, tone: "neutral" },
  partial: { label: "記録中", icon: PenLine, tone: "neutral" },
  complete: { label: "そろいました", icon: CheckCircle2, tone: "success" },
};

/** 状態をアイコン + 文字で示す（色だけに頼らない） */
export function StatusBadge({ status, label }: { status: EntryStatus; label?: string }) {
  const config = statusConfig[status];
  return (
    <Pill icon={config.icon} tone={config.tone}>
      {label ?? config.label}
    </Pill>
  );
}

export function Pill({
  icon: Icon,
  tone = "neutral",
  children,
}: {
  icon?: LucideIcon;
  tone?: "neutral" | "warning" | "success" | "error";
  children: ReactNode;
}) {
  const toneStyle = {
    neutral: { bg: "bg.muted", color: "text.secondary" },
    warning: { bg: "warning.subtle", color: "warning.text" },
    success: { bg: "success.subtle", color: "success.text" },
    error: { bg: "error.subtle", color: "error.text" },
  }[tone];
  return (
    <span
      className={css({
        display: "inline-flex",
        alignItems: "center",
        gap: "1",
        px: "2",
        py: "0.5",
        borderRadius: "full",
        fontSize: "xs",
        fontWeight: "bold",
        whiteSpace: "nowrap",
        ...toneStyle,
      })}
    >
      {Icon && <Icon size={13} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** 注意書き（未入力・不一致など） */
export function Notice({
  tone = "warning",
  children,
}: {
  tone?: "warning" | "info" | "error";
  children: ReactNode;
}) {
  const style = {
    warning: { bg: "warning.subtle", color: "warning.text" },
    info: { bg: "bg.muted", color: "text.secondary" },
    error: { bg: "error.subtle", color: "error.text" },
  }[tone];
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={css({
        display: "flex",
        gap: "2",
        alignItems: "flex-start",
        px: "3",
        py: "2",
        borderRadius: "md",
        fontSize: "sm",
        lineHeight: "1.6",
        ...style,
      })}
    >
      {tone === "info" ? (
        <Info size={16} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
      ) : (
        <AlertTriangle size={16} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
      )}
      <div>{children}</div>
    </div>
  );
}

export const cardClass = css({
  bg: "bg.surface",
  borderRadius: "xl",
  boxShadow: "0 0 0 1px token(colors.border.subtle), 0 1px 2px rgba(16, 24, 20, 0.04)",
  p: { base: "4", md: "5" },
  minW: "0",
});

/** 進み具合のバー。値は文字でも併記すること（色と長さだけに頼らない） */
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const ratio = max <= 0 ? 0 : Math.min(1, value / max);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={css({ h: "6px", borderRadius: "full", bg: "bg.muted", overflow: "hidden" })}
    >
      <div
        style={{ width: `${ratio * 100}%` }}
        className={css({
          h: "100%",
          borderRadius: "full",
          bg: ratio >= 1 ? "primary.500" : "primary.400",
          transitionProperty: "width",
          transitionDuration: "slow",
          transitionTimingFunction: "emphasized",
        })}
      />
    </div>
  );
}

export function Card({
  title,
  action,
  children,
  className,
  as: Tag = "section",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: "section" | "div";
}) {
  return (
    <Tag className={cx(cardClass, className)}>
      {(title || action) && (
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "2",
            mb: "3",
            minH: "32px",
          })}
        >
          {title && (
            <h2 className={css({ fontSize: "md", fontWeight: "bold", flex: "1", minW: "0" })}>
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </Tag>
  );
}

const switchButton = css({
  w: "44px",
  h: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "full",
  border: "none",
  bg: "transparent",
  color: "text.secondary",
  cursor: "pointer",
  transitionProperty: "background-color, transform",
  transitionDuration: "fast",
  _hover: { bg: "bg.muted", color: "text.primary" },
  _active: { transform: "scale(0.92)" },
  _disabled: { opacity: 0.3, cursor: "not-allowed", transform: "none" },
});

/**
 * 年月の切り替え（全画面で共通）。URL の ?month= を書き換える。
 * 未来の月には進めない。
 */
export function MonthSwitcher({ month }: { month: string }) {
  const navigate = useNavigate();
  const current = currentYearMonth();
  const options = monthRange(current, 60).toReversed();
  if (!options.includes(month)) options.push(month);
  const go = (next: string) =>
    navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        month: next === current ? undefined : next,
      }),
    });

  return (
    <div
      className={cx(
        "no-print",
        css({
          display: "inline-flex",
          alignItems: "center",
          gap: "0.5",
          bg: "bg.surface",
          borderRadius: "full",
          boxShadow: "0 0 0 1px token(colors.border.subtle)",
        }),
      )}
    >
      <button
        type="button"
        className={switchButton}
        aria-label="前の月"
        onClick={() => go(addMonths(month, -1))}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <label className={css({ position: "relative" })}>
        <span className={css({ srOnly: true })}>表示する年月</span>
        <select
          value={month}
          onChange={(event) => go(event.target.value)}
          className={css({
            appearance: "none",
            border: "none",
            bg: "transparent",
            fontSize: "16px",
            fontWeight: "bold",
            color: "text.primary",
            minH: "44px",
            px: "2",
            textAlign: "center",
            cursor: "pointer",
            fontVariantNumeric: "tabular-nums",
          })}
        >
          {options.map((ym) => (
            <option key={ym} value={ym}>
              {formatYearMonthJa(ym)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={switchButton}
        aria-label="次の月"
        disabled={month >= current}
        onClick={() => go(addMonths(month, 1))}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>
      {month !== current && (
        <button
          type="button"
          onClick={() => go(current)}
          className={css({
            minH: "36px",
            px: "3",
            mr: "1",
            borderRadius: "full",
            border: "none",
            bg: "bg.primary.subtle",
            color: "text.brand",
            fontSize: "xs",
            fontWeight: "bold",
            cursor: "pointer",
          })}
        >
          今月
        </button>
      )}
    </div>
  );
}

/** グラフの期間（3・6・12・24か月）の切り替え */
export function RangeToggle({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: (typeof RANGE_OPTIONS)[number]) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="期間"
      className={cx(
        "no-print",
        css({ display: "inline-flex", p: "0.5", gap: "0.5", bg: "bg.muted", borderRadius: "md" }),
      )}
    >
      {RANGE_OPTIONS.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className={css({
            minH: "32px",
            minW: "48px",
            px: "2",
            border: "none",
            borderRadius: "sm",
            fontSize: "xs",
            fontWeight: "bold",
            cursor: "pointer",
            bg: value === option ? "bg.raised" : "transparent",
            color: value === option ? "text.primary" : "text.secondary",
            boxShadow: value === option ? "1" : "none",
          })}
        >
          {option}か月
        </button>
      ))}
    </div>
  );
}

/** 画面の見出し。タイトル・年月切り替え・操作ボタン */
export function PageHeader({
  title,
  month,
  description,
  actions,
}: {
  title: string;
  month?: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header
      className={cx(
        "no-print",
        css({
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: "3",
          rowGap: "2",
          mb: "4",
        }),
      )}
    >
      <h1
        className={css({
          flex: "1 1 120px",
          minW: "0",
          fontSize: { base: "2xl", md: "3xl" },
          fontWeight: "bold",
          letterSpacing: "-0.01em",
          lineHeight: "1.3",
        })}
      >
        {title}
      </h1>
      {month && <MonthSwitcher month={month} />}
      {actions}
      {description && (
        <p
          className={css({
            flex: "1 1 100%",
            fontSize: "sm",
            color: "text.secondary",
            lineHeight: "1.6",
          })}
        >
          {description}
        </p>
      )}
    </header>
  );
}

/** 小さな数値の項目（ラベル + 金額） */
export function Stat({
  label,
  children,
  hint,
  size = "md",
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  size?: "md" | "lg";
}) {
  return (
    <div className={css({ minW: "0" })}>
      <div className={css({ fontSize: "xs", color: "text.tertiary", fontWeight: "bold" })}>
        {label}
      </div>
      <div
        className={css({
          fontSize: size === "lg" ? { base: "xl", md: "2xl" } : "lg",
          fontWeight: "bold",
          mt: "0.5",
          lineHeight: "1.3",
          overflowWrap: "anywhere",
        })}
      >
        {children}
      </div>
      {hint && (
        <div className={css({ fontSize: "xs", color: "text.tertiary", mt: "0.5" })}>{hint}</div>
      )}
    </div>
  );
}
