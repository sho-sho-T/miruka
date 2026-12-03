import type { ReactNode } from "react";

import { primaryButton, secondaryButton } from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

/**
 * 一括入力の保存バー。画面下部に貼り付き、入力しながら合計を確認できる。
 * スマホではボトムナビゲーションの上に表示する。
 */
export function SaveBar({
  summary,
  dirty,
  changeCount,
  hasErrors,
  saving,
  onSave,
  onReset,
  extra,
}: {
  summary: ReactNode;
  dirty: boolean;
  changeCount: number;
  hasErrors: boolean;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
  extra?: ReactNode;
}) {
  return (
    <div
      className={cx(
        "no-print",
        css({
          position: "sticky",
          bottom: { base: "calc(64px + env(safe-area-inset-bottom, 0px))", lg: "0" },
          zIndex: 20,
          mt: "3",
          mx: { base: "-4", md: "0" },
          px: { base: "4", md: "4" },
          py: "3",
          bg: "bg.glass",
          backdropFilter: "saturate(180%) blur(16px)",
          borderTop: "1px solid token(colors.border.subtle)",
          borderRadius: { md: "lg" },
          boxShadow: { md: "3" },
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "2",
        }),
      )}
    >
      <div className={css({ flex: "1 1 180px", minW: "0", fontSize: "sm" })} aria-live="polite">
        {summary}
        {dirty && (
          <div
            className={css({
              fontSize: "xs",
              color: hasErrors ? "error.text" : "text.tertiary",
              mt: "0.5",
            })}
          >
            {hasErrors ? "入力内容を確認してください" : `未保存の変更 ${changeCount}件`}
          </div>
        )}
      </div>
      {extra}
      {dirty && (
        <button
          type="button"
          className={cx(secondaryButton, css({ minH: "44px", px: "3" }))}
          onClick={onReset}
          disabled={saving}
        >
          取り消す
        </button>
      )}
      <button
        type="button"
        className={cx(primaryButton, css({ minH: "44px" }))}
        onClick={onSave}
        disabled={!dirty || hasErrors || saving || changeCount === 0}
      >
        {saving ? "保存中…" : "保存"}
      </button>
    </div>
  );
}
