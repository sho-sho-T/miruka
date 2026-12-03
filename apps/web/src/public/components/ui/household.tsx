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
  Clock3,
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
          color: signed && value < 0 ? "error.text" : undefined,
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
  empty: { label: "未入力", icon: CircleDashed, tone: "neutral" },
  partial: { label: "入力途中", icon: Clock3, tone: "warning" },
  complete: { label: "入力完了", icon: CheckCircle2, tone: "success" },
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
      <AlertTriangle size={16} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
      <div>{children}</div>
    </div>
  );
}

export const cardClass = css({
  bg: "bg.surface",
  borderRadius: "lg",
  boxShadow: "0 0 0 1px token(colors.border.subtle), 0 1px 2px rgba(16, 24, 20, 0.04)",
  p: { base: "4", md: "5" },
  minW: "0",
});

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
            <h2 className={css({ fontSize: "md", fontWeight: "bold", flex: "1" })}>{title}</h2>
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
  _hover: { bg: "bg.muted", color: "text.primary" },
  _disabled: { opacity: 0.3, cursor: "not-allowed" },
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
            color: value === option ? "text.primary" : "text.tertiary",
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
        css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "3", mb: "4" }),
      )}
    >
      <div className={css({ flex: "1 1 200px", minW: "0" })}>
        <h1
          className={css({
            fontSize: { base: "xl", md: "2xl" },
            fontWeight: "bold",
            letterSpacing: "-0.01em",
          })}
        >
          {title}
        </h1>
        {description && (
          <p className={css({ fontSize: "sm", color: "text.tertiary", mt: "0.5" })}>
            {description}
          </p>
        )}
      </div>
      {month && <MonthSwitcher month={month} />}
      {actions}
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
