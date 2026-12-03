import { Info, Undo2 } from "lucide-react";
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

const DURATION_MS = 5_000;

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
    const timer = setTimeout(() => setToast(null), DURATION_MS);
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
          bottom: "calc(var(--app-bottom-inset, env(safe-area-inset-bottom, 0px)) + 12px)",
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
            <Info size={18} aria-hidden="true" className={css({ flexShrink: 0, opacity: 0.7 })} />
            <span className={css({ flex: "1", minW: "0", wordBreak: "break-all" })}>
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
