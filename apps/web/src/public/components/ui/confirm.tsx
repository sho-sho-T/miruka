import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

import { dangerButton, primaryButton, secondaryButton } from "./primitives";

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 削除など、取り消せない操作。確認ボタンを控えめな赤にし、初期フォーカスを「やめる」側に置く */
  destructive?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm>(() => Promise.resolve(false));

/** アプリ内の確認ダイアログ。`await confirm({...})` で true / false が返る */
export function useConfirm() {
  return useContext(ConfirmContext);
}

interface Pending extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

/**
 * ブラウザ標準の confirm() の代わりに使う確認ダイアログ。
 * <dialog> の showModal() を使い、フォーカスの閉じ込め・Esc・背面の操作不可をブラウザに任せる。
 * スマホでは画面下からのシート、広い画面では中央のダイアログとして表示する。
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingRef = useRef<Pending | null>(null);
  pendingRef.current = pending;

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        // すでに開いている確認があれば「やめる」扱いにして差し替える
        pendingRef.current?.resolve(false);
        setPending({ ...options, resolve });
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !pending) return;
    if (!dialog.open) dialog.showModal();
    // 取り消せない操作では、うっかり Enter で進まないよう「やめる」側から始める
    dialog
      .querySelector<HTMLButtonElement>(
        pending.destructive ? "[data-confirm-cancel]" : "[data-confirm-ok]",
      )
      ?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [pending]);

  const settle = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <dialog
          ref={dialogRef}
          aria-labelledby="confirm-title"
          aria-describedby={pending.description ? "confirm-description" : undefined}
          onCancel={(event) => {
            event.preventDefault();
            settle(false);
          }}
          // 背景（dialog 自身）を押したら閉じる。キーボードでは Esc（onCancel）で閉じられる
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) settle(false);
          }}
          className={css({
            p: "0",
            border: "none",
            bg: "transparent",
            color: "text.primary",
            maxW: "none",
            maxH: "none",
            w: "100vw",
            h: "100dvh",
            m: "0",
            display: "flex",
            alignItems: { base: "flex-end", md: "center" },
            justifyContent: "center",
            overflow: "hidden",
            _backdrop: {
              bg: "bg.overlay",
              animation: "fadeIn token(durations.normal) ease-out",
            },
          })}
        >
          <div
            className={css({
              w: "100%",
              maxW: { base: "600px", md: "420px" },
              bg: "bg.surface",
              borderTopRadius: "xl",
              borderBottomRadius: { base: "0", md: "xl" },
              px: "5",
              pt: "6",
              pb: { base: "calc(env(safe-area-inset-bottom, 0px) + 20px)", md: "5" },
              boxShadow: "6",
              animation: {
                base: "sheetIn token(durations.slow) token(easings.emphasized)",
                md: "riseIn token(durations.normal) token(easings.standard)",
              },
            })}
          >
            <h2
              id="confirm-title"
              className={css({ fontSize: "lg", fontWeight: "bold", lineHeight: "1.5" })}
            >
              {pending.title}
            </h2>
            {pending.description && (
              <p
                id="confirm-description"
                className={css({
                  mt: "2",
                  fontSize: "sm",
                  color: "text.secondary",
                  lineHeight: "1.8",
                })}
              >
                {pending.description}
              </p>
            )}
            <div
              className={css({
                mt: "5",
                display: "flex",
                flexDirection: { base: "column-reverse", md: "row" },
                justifyContent: "flex-end",
                gap: "2",
              })}
            >
              <button
                type="button"
                className={cx(secondaryButton, css({ minH: "48px" }))}
                data-confirm-cancel
                onClick={() => settle(false)}
              >
                {pending.cancelLabel ?? "やめる"}
              </button>
              <button
                type="button"
                className={cx(
                  pending.destructive ? dangerButton : primaryButton,
                  css({ minH: "48px" }),
                )}
                data-confirm-ok
                onClick={() => settle(true)}
              >
                {pending.confirmLabel ?? "OK"}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}
