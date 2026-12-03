import { AlertCircle, CheckCircle2, Undo2 } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { css } from "~/styled-system/css";

interface ToastOptions {
  message: string;
  /** success: 保存できた / error: できなかった（長めに表示する） */
  tone?: "success" | "error";
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState extends ToastOptions {
  id: number;
}

const ToastContext = createContext<(toast: ToastOptions) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

const DURATION_MS = 4_000;
const ERROR_DURATION_MS = 9_000;

/**
 * 画面下部に固定されたバーがあれば、その上に表示する。
 * バーの高さは `--app-bottom-inset` で受け取る。
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const nextId = useRef(0);

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1;
    setToast({ ...options, id: nextId.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(null),
      toast.tone === "error" ? ERROR_DURATION_MS : DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={css({
          position: "fixed",
          left: "0",
          right: "0",
          // スマホでは上（ヘッダーの下）に出す。下は保存バーとボトムナビゲーションが使っている
          top: { base: "calc(60px + env(safe-area-inset-top, 0px))", lg: "auto" },
          bottom: { base: "auto", lg: "24px" },
          display: "flex",
          justifyContent: "center",
          px: "4",
          pointerEvents: "none",
          zIndex: 60,
        })}
      >
        {toast && (
          <div
            key={toast.id}
            className={css({
              pointerEvents: "auto",
              display: "flex",
              alignItems: "center",
              gap: "3",
              w: "100%",
              maxW: "560px",
              minH: "52px",
              pl: "4",
              pr: toast.actionLabel ? "1.5" : "4",
              py: "1.5",
              bg: "bg.inverse",
              color: "text.inverse",
              borderRadius: "lg",
              boxShadow: "5",
              fontSize: "sm",
              fontWeight: "medium",
              animation: "toastIn token(durations.slow) token(easings.emphasized)",
            })}
          >
            {toast.tone === "error" ? (
              <AlertCircle
                size={20}
                aria-hidden="true"
                className={css({
                  flexShrink: 0,
                  color: { base: "accent.300", _osDark: "accent.700" },
                })}
              />
            ) : (
              <CheckCircle2
                size={20}
                aria-hidden="true"
                className={css({
                  flexShrink: 0,
                  color: { base: "primary.300", _osDark: "primary.600" },
                  animation: "checkPop token(durations.slow) token(easings.emphasized)",
                })}
              />
            )}
            <span className={css({ flex: "1", minW: "0", overflowWrap: "anywhere" })}>
              {toast.message}
            </span>
            {toast.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className={css({
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "1.5",
                  minH: "40px",
                  px: "3",
                  borderRadius: "md",
                  color: { base: "primary.300", _osDark: "primary.700" },
                  fontWeight: "bold",
                  cursor: "pointer",
                  bg: "transparent",
                  border: "none",
                  whiteSpace: "nowrap",
                  _hover: { bg: "rgba(127, 127, 127, 0.16)" },
                  _active: { transform: "scale(0.96)" },
                })}
              >
                <Undo2 size={16} strokeWidth={2.5} aria-hidden="true" />
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
