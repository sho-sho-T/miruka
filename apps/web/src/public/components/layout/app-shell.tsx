import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowDownToLine, FileText, Home, Landmark, LogOut, Settings, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { Viewer } from "~/server/auth/auth-session";
import { css, cx } from "~/styled-system/css";

type NavPath = "/" | "/expenses" | "/income" | "/assets" | "/report" | "/settings";

const NAV_ITEMS: readonly { to: NavPath; label: string; icon: LucideIcon; mobile: boolean }[] = [
  { to: "/", label: "ホーム", icon: Home, mobile: true },
  { to: "/expenses", label: "支出", icon: Wallet, mobile: true },
  { to: "/income", label: "収入", icon: ArrowDownToLine, mobile: true },
  { to: "/assets", label: "資産", icon: Landmark, mobile: true },
  { to: "/report", label: "レポート", icon: FileText, mobile: true },
  { to: "/settings", label: "設定", icon: Settings, mobile: false },
];

/** 表示中の年月を画面をまたいで引き継ぐ */
function useMonthSearch(): { month?: string } {
  const month = useRouterState({
    select: (state) => (state.location.search as { month?: unknown }).month,
  });
  return typeof month === "string" ? { month } : {};
}

/** ログアウト（Auth.js の signout に POST する） */
export function LogoutButton({ className }: { className?: string }) {
  return (
    <form method="post" action="/api/auth/signout">
      <input type="hidden" name="callbackUrl" value="/login" />
      <button type="submit" className={className}>
        <LogOut size={18} aria-hidden="true" />
        ログアウト
      </button>
    </form>
  );
}

const sidebarLink = css({
  display: "flex",
  alignItems: "center",
  gap: "3",
  minH: "44px",
  px: "3",
  borderRadius: "md",
  color: "text.secondary",
  fontWeight: "bold",
  fontSize: "sm",
  textDecoration: "none",
  _hover: { bg: "bg.muted", color: "text.primary" },
  "&[data-status=active]": { bg: "bg.primary.subtle", color: "text.brand" },
});

export function AppShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const search = useMonthSearch();
  return (
    <div
      className={css({
        minH: "100dvh",
        display: { base: "block", lg: "grid" },
        gridTemplateColumns: { lg: "232px 1fr" },
      })}
    >
      {/* PC: サイドバー */}
      <aside
        className={cx(
          "no-print",
          css({
            display: { base: "none", lg: "flex" },
            flexDirection: "column",
            gap: "1",
            position: "sticky",
            top: "0",
            h: "100dvh",
            px: "3",
            py: "5",
            borderRight: "1px solid token(colors.border.subtle)",
            bg: "bg.surface",
          }),
        )}
      >
        <Link
          to="/"
          search={search}
          className={css({
            px: "3",
            pb: "4",
            fontSize: "xl",
            fontWeight: "bold",
            color: "text.primary",
            textDecoration: "none",
            letterSpacing: "-0.02em",
          })}
        >
          miruka
        </Link>
        <nav
          aria-label="メインメニュー"
          className={css({ display: "flex", flexDirection: "column", gap: "1" })}
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              search={to === "/settings" ? {} : search}
              className={sidebarLink}
              activeOptions={{ exact: to === "/", includeSearch: false }}
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <div
          className={css({
            mt: "auto",
            px: "3",
            fontSize: "xs",
            color: "text.tertiary",
            display: "flex",
            flexDirection: "column",
            gap: "2",
          })}
        >
          <div>
            <div className={css({ fontWeight: "bold", color: "text.secondary", fontSize: "sm" })}>
              {viewer.name}
            </div>
          </div>
          <LogoutButton
            className={css({
              display: "inline-flex",
              alignItems: "center",
              gap: "2",
              minH: "40px",
              px: "0",
              border: "none",
              bg: "transparent",
              color: "text.secondary",
              fontWeight: "bold",
              cursor: "pointer",
              _hover: { color: "text.primary" },
            })}
          />
        </div>
      </aside>

      {/* スマホ: 上部バー */}
      <header
        className={cx(
          "no-print",
          css({
            display: { base: "flex", lg: "none" },
            alignItems: "center",
            position: "sticky",
            top: "0",
            zIndex: 30,
            px: "4",
            pt: "env(safe-area-inset-top, 0px)",
            minH: "calc(52px + env(safe-area-inset-top, 0px))",
            bg: "bg.glass",
            backdropFilter: "saturate(180%) blur(16px)",
            borderBottom: "1px solid token(colors.border.subtle)",
          }),
        )}
      >
        <Link
          to="/"
          search={search}
          className={css({
            fontSize: "lg",
            fontWeight: "bold",
            color: "text.primary",
            textDecoration: "none",
          })}
        >
          miruka
        </Link>
        <Link
          to="/settings"
          aria-label="設定"
          className={css({
            ml: "auto",
            w: "44px",
            h: "44px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "full",
            color: "text.secondary",
            _hover: { bg: "bg.muted" },
            "&[data-status=active]": { color: "text.brand" },
          })}
        >
          <Settings size={22} aria-hidden="true" />
        </Link>
      </header>

      <main
        className={css({
          minW: "0",
          w: "100%",
          maxW: "1200px",
          mx: "auto",
          px: { base: "4", md: "6", lg: "8" },
          pt: { base: "4", lg: "8" },
          pb: { base: "calc(96px + env(safe-area-inset-bottom, 0px))", lg: "12" },
          "@media print": { p: "0", maxW: "none" },
        })}
      >
        {children}
      </main>

      {/* スマホ: ボトムナビゲーション（片手で届く位置） */}
      <nav
        aria-label="メインメニュー"
        className={cx(
          "no-print",
          css({
            display: { base: "grid", lg: "none" },
            gridTemplateColumns: "repeat(5, 1fr)",
            position: "fixed",
            left: "0",
            right: "0",
            bottom: "0",
            zIndex: 40,
            pb: "env(safe-area-inset-bottom, 0px)",
            bg: "bg.glass",
            backdropFilter: "saturate(180%) blur(16px)",
            borderTop: "1px solid token(colors.border.subtle)",
          }),
        )}
        style={{
          ["--app-bottom-inset" as string]: "calc(64px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {NAV_ITEMS.filter((item) => item.mobile).map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            search={search}
            activeOptions={{ exact: to === "/", includeSearch: false }}
            className={css({
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5",
              minH: "60px",
              fontSize: "10px",
              fontWeight: "bold",
              color: "text.tertiary",
              textDecoration: "none",
              "&[data-status=active]": { color: "text.brand" },
            })}
          >
            <Icon size={22} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
