import type { ClipboardEvent, KeyboardEvent } from "react";

import { amountToInput, parseAmountInput } from "~/public/lib/format";
import { css } from "~/styled-system/css";

export const amountInputClass = css({
  w: "100%",
  minH: "44px",
  px: "3",
  border: "1px solid",
  borderColor: "border.default",
  borderRadius: "md",
  bg: "bg.raised",
  color: "text.primary",
  // 16px 未満だと iOS Safari でフォーカス時に拡大される
  fontSize: "16px",
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  _placeholder: { color: "text.disabled" },
  _focus: {
    outline: "none",
    borderColor: "border.focus",
    boxShadow: "0 0 0 3px token(colors.bg.primary.muted)",
  },
  _disabled: { bg: "bg.muted", color: "text.disabled", cursor: "not-allowed" },
  "&[aria-invalid=true]": { borderColor: "error.DEFAULT" },
  "&[data-changed=true]": { bg: "bg.accent.subtle" },
});

/**
 * 金額の入力欄。数字キーボードを表示し、Enter で次の欄へ移る。
 * 複数行を貼り付けると、次の欄へ順に流し込む（家計簿アプリからのコピー用）。
 */
export function AmountField({
  id,
  index,
  group,
  value,
  onChange,
  onPasteLines,
  invalid,
  changed,
  disabled,
  label,
  placeholder = "未入力",
}: {
  id: string;
  index: number;
  group: string;
  value: string;
  onChange: (text: string) => void;
  onPasteLines?: (index: number, lines: string[]) => void;
  invalid?: boolean;
  changed?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
}) {
  const focusNext = (from: HTMLInputElement, delta: number) => {
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        `input[data-amount-group="${group}"]:not(:disabled)`,
      ),
    );
    const next = inputs[inputs.indexOf(from) + delta];
    next?.focus();
    next?.select();
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="next"
      aria-label={label}
      aria-invalid={invalid || undefined}
      data-changed={changed || undefined}
      data-amount-group={group}
      data-index={index}
      value={value}
      disabled={disabled}
      placeholder={disabled ? "" : placeholder}
      className={amountInputClass}
      onChange={(event) => onChange(event.target.value)}
      onFocus={(event) => {
        event.target.select();
        event.target.scrollIntoView({ block: "center", behavior: "smooth" });
      }}
      onBlur={(event) => {
        const parsed = parseAmountInput(event.target.value);
        if (parsed.ok) {
          const formatted = amountToInput(parsed.value);
          if (formatted !== event.target.value) onChange(formatted);
        }
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
          event.preventDefault();
          focusNext(event.currentTarget, event.shiftKey ? -1 : 1);
        }
      }}
      onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
        if (!onPasteLines) return;
        const text = event.clipboardData.getData("text");
        const lines = text.split(/\r?\n|\t/).map((line) => line.trim());
        while (lines.length > 0 && lines.at(-1) === "") lines.pop();
        if (lines.length > 1) {
          event.preventDefault();
          onPasteLines(index, lines);
        }
      }}
    />
  );
}
