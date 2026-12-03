import { Link } from "@tanstack/react-router";
import { ChevronLeft, Minus, Plus, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

/** 押したときに少し沈む。タップしたことを指で感じられるようにする */
const pressable = {
  transitionProperty: "background-color, border-color, color, transform, box-shadow, opacity",
  transitionDuration: "fast",
  transitionTimingFunction: "standard",
  _active: { transform: "scale(0.97)" },
} as const;

/** スマホ幅を基準に、画面中央へ最大 600px で表示する */
export function Screen({
  children,
  withBottomBar,
}: {
  children: ReactNode;
  withBottomBar?: boolean;
}) {
  return (
    <div
      className={css({
        maxW: "600px",
        mx: "auto",
        minH: "100dvh",
        px: "4",
        pt: "calc(env(safe-area-inset-top, 0px) + 8px)",
        pb: withBottomBar
          ? "calc(env(safe-area-inset-bottom, 0px) + 200px)"
          : "calc(env(safe-area-inset-bottom, 0px) + 40px)",
      })}
    >
      {children}
    </div>
  );
}

/** サブ画面の見出し。上部に固定し、左上からひとつ前の画面へ戻れる */
export function ScreenHeader({
  title,
  backTo = "/",
  backLabel,
}: {
  title: string;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <header
      className={css({
        position: "sticky",
        top: "0",
        zIndex: 40,
        mx: "-4",
        mt: "calc(-1 * (env(safe-area-inset-top, 0px) + 8px))",
        mb: "4",
        px: "2",
        pt: "calc(env(safe-area-inset-top, 0px) + 6px)",
        pb: "1.5",
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        alignItems: "center",
        bg: "bg.glass",
        backdropFilter: "saturate(180%) blur(16px)",
        borderBottom: "1px solid token(colors.border.subtle)",
      })}
    >
      <Link
        to={backTo}
        aria-label="戻る"
        className={css({
          justifySelf: "start",
          display: "inline-flex",
          alignItems: "center",
          gap: "0.5",
          minH: "44px",
          pl: "1",
          pr: "3",
          borderRadius: "full",
          color: "text.brand",
          fontSize: "sm",
          fontWeight: "bold",
          textDecoration: "none",
          ...pressable,
          _hover: { bg: "bg.primary.subtle", color: "text.brand" },
        })}
      >
        <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
        {backLabel ?? (backTo === "/" ? "リスト" : "戻る")}
      </Link>
      <h1 className={css({ fontSize: "md", fontWeight: "bold", textAlign: "center" })}>{title}</h1>
      <span />
    </header>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onClick,
  size = 44,
  iconSize = 22,
  tone = "default",
  className,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  size?: number;
  iconSize?: number;
  tone?: "default" | "subtle";
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={cx(
        css({
          flexShrink: 0,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "full",
          border: "none",
          bg: "transparent",
          color: tone === "subtle" ? "text.tertiary" : "text.secondary",
          cursor: "pointer",
          ...pressable,
          _hover: { bg: "bg.muted", color: "text.primary" },
        }),
        className,
      )}
    >
      <Icon size={iconSize} aria-hidden="true" />
    </button>
  );
}

export const iconLinkStyle = css({
  flexShrink: 0,
  w: "44px",
  h: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "full",
  color: "text.secondary",
  textDecoration: "none",
  ...pressable,
  _hover: { bg: "bg.muted", color: "text.primary" },
});

export function Badge({
  children,
  tone = "primary",
}: {
  children: ReactNode;
  tone?: "primary" | "accent";
}) {
  return (
    <span
      className={css({
        minW: "22px",
        h: "22px",
        px: "1.5",
        borderRadius: "full",
        bg: tone === "accent" ? "bg.accent" : "bg.primary",
        color: tone === "accent" ? "neutral.900" : "text.onPrimary",
        fontSize: "xs",
        fontWeight: "bold",
        fontVariantNumeric: "tabular-nums",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      {children}
    </span>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={css({
        display: "flex",
        p: "1",
        gap: "1",
        bg: "bg.muted",
        borderRadius: "md",
      })}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={css({
              flex: "1",
              minW: "0",
              minH: "40px",
              px: "2",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "1.5",
              borderRadius: "sm",
              border: "none",
              fontSize: "sm",
              fontWeight: "bold",
              whiteSpace: "nowrap",
              cursor: "pointer",
              transitionProperty: "background-color, color, box-shadow",
              transitionDuration: "normal",
              transitionTimingFunction: "standard",
              bg: selected ? { base: "bg.raised", _osDark: "neutral.700" } : "transparent",
              color: selected ? "text.primary" : "text.tertiary",
              boxShadow: selected ? "2" : "none",
              _hover: { color: "text.primary" },
            })}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  value,
  min = 1,
  max = 99,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const button = css({
    w: "44px",
    h: "44px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "full",
    border: "none",
    bg: "bg.raised",
    color: "text.primary",
    boxShadow: "1",
    cursor: "pointer",
    ...pressable,
    _disabled: { opacity: 0.35, cursor: "not-allowed", transform: "none" },
  });
  return (
    <div
      role="group"
      aria-label={label}
      className={css({
        display: "inline-flex",
        alignItems: "center",
        gap: "1",
        p: "1",
        borderRadius: "full",
        bg: "bg.muted",
      })}
    >
      <button
        type="button"
        aria-label="減らす"
        className={button}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={18} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className={css({
          minW: "44px",
          textAlign: "center",
          fontSize: "lg",
          fontWeight: "bold",
          fontVariantNumeric: "tabular-nums",
        })}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="増やす"
        className={button}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  );
}

/** 画面下からせり上がるシート（確認ダイアログの代わりに、操作をまとめて置く） */
export function Sheet({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 開いている間は背面をスクロールさせず、閉じたら元の要素へフォーカスを戻す
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className={css({
        position: "fixed",
        inset: "0",
        zIndex: 70,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      })}
    >
      <button
        type="button"
        aria-label="閉じる"
        tabIndex={-1}
        onClick={onClose}
        className={css({
          position: "absolute",
          inset: "0",
          bg: "bg.overlay",
          border: "none",
          cursor: "default",
          animation: "fadeIn token(durations.normal) ease-out",
        })}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={css({
          position: "relative",
          w: "100%",
          maxW: "600px",
          maxH: "calc(100dvh - 48px)",
          overflowY: "auto",
          bg: "bg.surface",
          borderTopRadius: "xl",
          px: "5",
          pt: "2",
          pb: "calc(env(safe-area-inset-bottom, 0px) + 24px)",
          display: "flex",
          flexDirection: "column",
          gap: "5",
          boxShadow: "6",
          outline: "none",
          animation: "sheetIn token(durations.slow) token(easings.emphasized)",
        })}
      >
        <div
          aria-hidden="true"
          className={css({
            alignSelf: "center",
            w: "40px",
            h: "5px",
            borderRadius: "full",
            bg: "border.default",
          })}
        />
        <div className={css({ display: "flex", alignItems: "flex-start", gap: "3" })}>
          <div className={css({ flex: "1", minW: "0", pt: "1.5" })}>
            <h2
              className={css({
                fontSize: "xl",
                fontWeight: "bold",
                lineHeight: "1.35",
                wordBreak: "break-all",
              })}
            >
              {title}
            </h2>
            {description && (
              <p className={css({ mt: "1", fontSize: "sm", color: "text.tertiary" })}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={css({
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: "1",
              minH: "40px",
              px: "3.5",
              borderRadius: "full",
              border: "none",
              bg: "bg.muted",
              color: "text.primary",
              fontSize: "sm",
              fontWeight: "bold",
              cursor: "pointer",
              ...pressable,
              _hover: { bg: "bg.pressed" },
            })}
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
            完了
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FieldLabel({ children, icon: Icon }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "1.5",
        fontSize: "xs",
        fontWeight: "bold",
        letterSpacing: "0.04em",
        color: "text.tertiary",
        mb: "2",
        px: "1",
      })}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  icon: Icon,
  tone = "neutral",
  children,
}: {
  title: string;
  icon?: LucideIcon;
  tone?: "neutral" | "brand" | "accent";
  children?: ReactNode;
}) {
  const toneStyle = {
    neutral: { bg: "bg.muted", color: "text.tertiary" },
    brand: { bg: "bg.primary.subtle", color: "text.brand" },
    accent: { bg: "bg.accent.subtle", color: "text.accent" },
  }[tone];
  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        color: "text.tertiary",
        py: "12",
        px: "6",
        animation: "riseIn token(durations.slow) token(easings.standard)",
      })}
    >
      {Icon && (
        <div
          className={css({
            w: "72px",
            h: "72px",
            mb: "4",
            borderRadius: "full",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            ...toneStyle,
          })}
        >
          <Icon size={32} strokeWidth={1.75} aria-hidden="true" />
        </div>
      )}
      <p className={css({ fontWeight: "bold", fontSize: "md", color: "text.primary", mb: "1.5" })}>
        {title}
      </p>
      {children && (
        <div className={css({ fontSize: "sm", lineHeight: "1.8", maxW: "320px" })}>{children}</div>
      )}
    </div>
  );
}

const buttonBase = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "2",
  minH: "48px",
  px: "5",
  borderRadius: "md",
  fontWeight: "bold",
  fontSize: "md",
  cursor: "pointer",
  whiteSpace: "nowrap",
  ...pressable,
  _disabled: { opacity: 0.45, cursor: "not-allowed", transform: "none" },
} as const;

export const primaryButton = css({
  ...buttonBase,
  border: "none",
  bg: "bg.primary",
  color: "text.onPrimary",
  boxShadow: "0 1px 2px rgba(20, 133, 82, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.12)",
  _hover: { bg: "bg.primary.hover" },
});

export const secondaryButton = css({
  ...buttonBase,
  border: "1px solid",
  borderColor: "border.default",
  bg: "bg.raised",
  color: "text.primary",
  _hover: { bg: "bg.muted" },
});

export const tonalButton = css({
  ...buttonBase,
  border: "none",
  bg: "bg.primary.subtle",
  color: "text.brand",
  _hover: { bg: "bg.primary.muted" },
});

export const dangerButton = css({
  ...buttonBase,
  border: "none",
  bg: "error.subtle",
  color: "error.text",
  _hover: { bg: "error.subtle", opacity: 0.85 },
});

export const cardStyle = css({
  borderRadius: "lg",
  bg: "bg.surface",
  boxShadow: "0 0 0 1px token(colors.border.subtle), 0 1px 2px rgba(16, 24, 20, 0.04)",
});

export const textInputStyle = css({
  w: "100%",
  minH: "50px",
  px: "4",
  border: "1px solid",
  borderColor: "border.default",
  borderRadius: "md",
  // 16px 未満だと iOS Safari でフォーカス時に画面が拡大される
  fontSize: "16px",
  bg: "bg.raised",
  color: "text.primary",
  transitionProperty: "border-color, box-shadow",
  transitionDuration: "fast",
  _placeholder: { color: "text.disabled" },
  _focusVisible: {
    outline: "none",
    borderColor: "border.focus",
    boxShadow: "0 0 0 3px token(colors.bg.primary.muted)",
  },
  _focus: {
    outline: "none",
    borderColor: "border.focus",
    boxShadow: "0 0 0 3px token(colors.bg.primary.muted)",
  },
});

/** 一覧の見出し（件数つき） */
export function SectionHeading({
  icon: Icon,
  title,
  count,
  action,
  muted,
}: {
  icon?: LucideIcon;
  title: string;
  count?: number;
  action?: ReactNode;
  muted?: boolean;
}) {
  return (
    <div
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "2",
        minH: "36px",
        px: "1",
        mb: "2",
      })}
    >
      {Icon && (
        <Icon
          size={18}
          aria-hidden="true"
          className={css({ color: muted ? "text.tertiary" : "text.brand" })}
        />
      )}
      <h2
        className={css({
          fontSize: "md",
          fontWeight: "bold",
          color: muted ? "text.secondary" : "text.primary",
        })}
      >
        {title}
        {count !== undefined && (
          <span
            className={css({
              ml: "1.5",
              color: "text.tertiary",
              fontWeight: "bold",
              fontVariantNumeric: "tabular-nums",
            })}
          >
            （{count}）
          </span>
        )}
      </h2>
      {action && <div className={css({ ml: "auto" })}>{action}</div>}
    </div>
  );
}

export { cx };
