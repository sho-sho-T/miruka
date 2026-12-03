import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

/** 押したときに少し沈む。タップしたことを指で感じられるようにする */
const pressable = {
  transitionProperty: "background-color, border-color, color, transform, box-shadow, opacity",
  transitionDuration: "fast",
  transitionTimingFunction: "standard",
  _active: { transform: "scale(0.97)" },
} as const;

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
  onClick?: () => void | Promise<void>;
  size?: number;
  iconSize?: number;
  tone?: "default" | "subtle";
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => void onClick?.()}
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
      {options.map((option, index) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            // ラジオグループとして、Tab では選択中の1つにだけ止まり、矢印キーで切り替える
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              const delta =
                event.key === "ArrowRight" || event.key === "ArrowDown"
                  ? 1
                  : event.key === "ArrowLeft" || event.key === "ArrowUp"
                    ? -1
                    : 0;
              if (delta === 0) return;
              event.preventDefault();
              const next = options[(index + delta + options.length) % options.length]!;
              onChange(next.value);
              const buttons =
                event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                  "[role=radio]",
                );
              buttons?.[(index + delta + options.length) % options.length]?.focus();
            }}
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
              color: selected ? "text.primary" : "text.secondary",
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
        py: "8",
        px: "4",
        animation: "riseIn token(durations.slow) token(easings.standard)",
      })}
    >
      {Icon && (
        <div
          className={css({
            w: "56px",
            h: "56px",
            mb: "3",
            borderRadius: "full",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            ...toneStyle,
          })}
        >
          <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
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

const chipBase = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "1.5",
  minH: "40px",
  px: "3.5",
  borderRadius: "full",
  fontWeight: "bold",
  fontSize: "sm",
  cursor: "pointer",
  whiteSpace: "nowrap",
  ...pressable,
  _disabled: { opacity: 0.45, cursor: "not-allowed", transform: "none" },
} as const;

/** 小さめの補助ボタン（カードの見出し横や、入力の近道に使う） */
export const chipButton = css({
  ...chipBase,
  border: "1px solid",
  borderColor: "border.default",
  bg: "bg.raised",
  color: "text.primary",
  _hover: { bg: "bg.muted" },
});

export const chipButtonTonal = css({
  ...chipBase,
  border: "none",
  bg: "bg.primary.subtle",
  color: "text.brand",
  _hover: { bg: "bg.primary.muted" },
  "&[aria-pressed=true]": { bg: "bg.primary.muted" },
});

/** 複数の中から選んでいる1つを示すチップ（chipButtonTonal と並べて使う） */
export const chipButtonSelected = css({
  ...chipBase,
  border: "none",
  bg: "bg.primary",
  color: "text.onPrimary",
  _hover: { bg: "bg.primary.hover" },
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
  _placeholder: { color: "text.placeholder" },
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

export { cx };
