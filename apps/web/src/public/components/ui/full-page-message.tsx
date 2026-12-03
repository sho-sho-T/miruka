import { useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { css, cx } from "~/styled-system/css";

import { primaryButton, secondaryButton } from "./primitives";

/** 画面全体を使うメッセージ（見つからない・読み込めない） */
export function FullPageMessage({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={css({
        minH: "60dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: "2",
        p: "6",
      })}
    >
      <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="25" cy="32" r="13" fill="#a8e6c4" />
        <circle cx="39" cy="32" r="13" fill="#ffd060" fillOpacity=".9" />
      </svg>
      <h1 className={css({ fontSize: "xl", fontWeight: "bold", mt: "2" })}>{title}</h1>
      {description && (
        <p
          className={css({
            fontSize: "sm",
            color: "text.secondary",
            lineHeight: "1.8",
            maxW: "360px",
          })}
        >
          {description}
        </p>
      )}
      {children && (
        <div
          className={css({
            display: "flex",
            gap: "2",
            flexWrap: "wrap",
            justifyContent: "center",
            mt: "4",
          })}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** データの読み込みに失敗したとき。入力済みのデータは失われていないことを伝え、再試行できるようにする */
export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <FullPageMessage
      title="うまく読み込めませんでした"
      description="通信が不安定かもしれません。保存済みのデータはそのまま残っています。"
    >
      <button
        type="button"
        className={primaryButton}
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        もう一度読み込む
      </button>
      <a href="/" className={cx(secondaryButton, css({ textDecoration: "none" }))}>
        ホームへ戻る
      </a>
    </FullPageMessage>
  );
}
