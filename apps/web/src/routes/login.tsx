import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { LogoutButton } from "~/public/components/layout/app-shell";
import { Notice } from "~/public/components/ui/household";
import { primaryButton, secondaryButton } from "~/public/components/ui/primitives";
import { css, cx } from "~/styled-system/css";

interface LoginSearch {
  callbackUrl?: string;
  error?: string;
}

/** 自分のサイト内のパスだけを戻り先にする（オープンリダイレクト対策） */
function safeCallback(url: string | undefined): string {
  if (!url) return "/";
  try {
    // 外部の URL が渡されても、パス部分だけを使う
    const parsed = new URL(url, "http://localhost");
    return parsed.pathname.startsWith("/login") ? "/" : parsed.pathname + parsed.search;
  } catch {
    return "/";
  }
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    callbackUrl: typeof search.callbackUrl === "string" ? search.callbackUrl : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({ meta: [{ title: "ログイン | miruka" }] }),
  component: LoginPage,
});

async function signInWithGoogle(callbackUrl: string) {
  const res = await fetch("/api/auth/csrf");
  const { csrfToken } = (await res.json()) as { csrfToken: string };
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/auth/signin/google";
  for (const [name, value] of Object.entries({ csrfToken, callbackUrl })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

function LoginPage() {
  const { callbackUrl, error } = Route.useSearch();
  const [pending, setPending] = useState(false);
  const denied = error === "AccessDenied";

  return (
    <main
      className={css({
        minH: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: "5",
        py: "10",
      })}
    >
      <div
        className={css({
          w: "100%",
          maxW: "380px",
          display: "flex",
          flexDirection: "column",
          gap: "6",
          textAlign: "center",
        })}
      >
        <div>
          <svg
            width="72"
            height="72"
            viewBox="0 0 64 64"
            aria-hidden="true"
            className={css({ mx: "auto", mb: "4" })}
          >
            <rect width="64" height="64" rx="15" fill="#105537" />
            <circle cx="25" cy="32" r="13" fill="#a8e6c4" />
            <circle cx="39" cy="32" r="13" fill="#ffd060" fillOpacity=".92" />
          </svg>
          <h1 className={css({ fontSize: "3xl", fontWeight: "bold", letterSpacing: "-0.02em" })}>
            miruka
          </h1>
          <p
            className={css({ mt: "2", color: "text.secondary", fontSize: "md", lineHeight: "1.8" })}
          >
            ふたりのお金を、いっしょに見る。
          </p>
        </div>
        {denied && (
          <Notice tone="error">
            このアカウントは利用できません。登録された Google アカウントでログインしてください。
          </Notice>
        )}
        {error && !denied && (
          <Notice tone="error">ログインできませんでした。もう一度お試しください。</Notice>
        )}
        <button
          type="button"
          className={primaryButton}
          disabled={pending}
          onClick={() => {
            setPending(true);
            void signInWithGoogle(safeCallback(callbackUrl)).catch(() => setPending(false));
          }}
        >
          {pending ? "Google に移動しています…" : "Google でログイン"}
        </button>
        {denied && <LogoutButton className={cx(secondaryButton, css({ w: "100%" }))} />}
        <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
          登録されたふたりの Google アカウントだけが使えます。
        </p>
      </div>
    </main>
  );
}
