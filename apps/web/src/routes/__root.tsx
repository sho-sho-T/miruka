import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { FullPageMessage } from "~/public/components/ui/full-page-message";
import { primaryButton } from "~/public/components/ui/primitives";
import type { RouterContext } from "~/public/lib/router-context";

import globalCss from "~/styles/global.css?url";

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "color-scheme", content: "light dark" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#f6f7f4", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#0e1210", media: "(prefers-color-scheme: dark)" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "miruka" },
      { title: "miruka" },
    ],
    links: [
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+Mono:wght@400;700&display=swap",
      },
      { rel: "stylesheet", href: globalCss },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  // ハイドレーション完了の目印（e2e テストが入力を始めるタイミングに使う）
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);
  return <Outlet />;
}

function NotFound() {
  return (
    <FullPageMessage
      title="このページは見つかりませんでした"
      description="URL が変わったか、入力に間違いがあるかもしれません。"
    >
      <Link to="/" className={primaryButton}>
        ホームへ戻る
      </Link>
    </FullPageMessage>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
