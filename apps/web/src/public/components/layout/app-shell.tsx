import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookHeart,
  ChartLine,
  Coins,
  Home,
  LogOut,
  PiggyBank,
  Receipt,
  Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import type { Viewer } from "~/server/auth/auth-session";
import { css, cx } from "~/styled-system/css";

type NavPath = "/" | "/expenses" | "/income" | "/assets" | "/report" | "/trends" | "/settings";

const NAV_ITEMS: readonly { to: NavPath; label: string; icon: LucideIcon; mobile: boolean }[] = [
  { to: "/", label: "ホーム", icon: Home, mobile: true },
  { to: "/expenses", label: "支出", icon: Receipt, mobile: true },
  { to: "/income", label: "収入", icon: Coins, mobile: true },
  { to: "/assets", label: "資産", icon: PiggyBank, mobile: true },
  { to: "/report", label: "ふりかえり", icon: BookHeart, mobile: true },
  // スマホの下のメニューは5つまで。推移は上部バーと各画面のリンクから開く
  { to: "/trends", label: "推移", icon: ChartLine, mobile: false },
  { to: "/settings", label: "設定", icon: Settings, mobile: false },
];

const headerIconLink = css({
  w: "44px",
  h: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "full",
  color: "text.secondary",
  _hover: { bg: "bg.muted" },
  "&[data-status=active]": { color: "text.brand", bg: "bg.primary.subtle" },
});

/** 年月を引き継がない画面 */
const MONTHLESS_PATHS = new Set<NavPath>(["/trends", "/settings"]);

/** 表示中の年月を画面をまたいで引き継ぐ */
function useMonthSearch(): { month?: string } {
  const month = useRouterState({
    select: (state) => (state.location.search as { month?: unknown }).month,
  });
  return typeof month === "string" ? { month } : {};
}

/** アプリアイコン画像（元画像は apps/web/assets/app-icon.png） */
export function AppIcon({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <img
      src="/icon-192.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={className}
    />
  );
}

/** ロゴ（アプリアイコン + アプリ名） */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className={css({ display: "inline-flex", alignItems: "center", gap: "2" })}>
      <AppIcon size={size} />
      <span
        className={css({
          fontSize: size >= 28 ? "xl" : "lg",
          fontWeight: "bold",
          letterSpacing: "-0.02em",
          color: "text.primary",
        })}
      >
        miruka
      </span>
    </span>
  );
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

/**
 * 画面の移動中に上端へ細い進捗バーを出す。
 * 一瞬で終わる移動ではちらつかないよう、少し待ってから表示する。
 */
function NavigationProgress() {
  const loading = useRouterState({ select: (state) => state.status === "pending" });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!loading) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), 180);
    return () => clearTimeout(timer);
  }, [loading]);
  if (!visible) return null;
  return (
    <div
      role="progressbar"
      aria-label="読み込み中"
      className={cx(
        "no-print",
        css({
          position: "fixed",
          top: "0",
          left: "0",
          right: "0",
          h: "3px",
          zIndex: 80,
          overflow: "hidden",
          pointerEvents: "none",
        }),
      )}
    >
      <div
        className={css({
          h: "100%",
          bg: "bg.primary",
          transformOrigin: "left",
          animation: "progressSlide 1.6s token(easings.standard) forwards",
        })}
      />
    </div>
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
  transitionProperty: "background-color, color",
  transitionDuration: "fast",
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
      <a
        href="#main"
        className={cx(
          "no-print",
          css({
            position: "fixed",
            top: "2",
            left: "2",
            zIndex: 90,
            px: "4",
            py: "2.5",
            borderRadius: "md",
            bg: "bg.inverse",
            color: "text.inverse",
            fontSize: "sm",
            fontWeight: "bold",
            textDecoration: "none",
            transform: "translateY(-200%)",
            _focusVisible: { transform: "translateY(0)", color: "text.inverse" },
          }),
        )}
      >
        本文へ移動
      </a>
      <NavigationProgress />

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
          aria-label="miruka ホーム"
          className={css({ px: "3", pb: "5", textDecoration: "none" })}
        >
          <Logo />
        </Link>
        <nav
          aria-label="メインメニュー"
          className={css({ display: "flex", flexDirection: "column", gap: "1" })}
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              search={MONTHLESS_PATHS.has(to) ? {} : search}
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
            display: "flex",
            flexDirection: "column",
            gap: "2",
          })}
        >
          <div className={css({ display: "flex", alignItems: "center", gap: "2", minW: "0" })}>
            <span
              aria-hidden="true"
              className={css({
                flexShrink: 0,
                w: "32px",
                h: "32px",
                borderRadius: "full",
                bg: "bg.primary.muted",
                color: "text.brand",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "sm",
                fontWeight: "bold",
              })}
            >
              {viewer.name.slice(0, 1)}
            </span>
            <span
              className={css({
                fontWeight: "bold",
                color: "text.secondary",
                fontSize: "sm",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              })}
            >
              {viewer.name}
            </span>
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
              fontSize: "sm",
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
            pl: "4",
            pr: "2",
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
          aria-label="miruka ホーム"
          className={css({ textDecoration: "none", display: "inline-flex" })}
        >
          <Logo size={24} />
        </Link>
        <Link
          to="/trends"
          search={{}}
          aria-label="推移"
          className={cx(headerIconLink, css({ ml: "auto" }))}
        >
          <ChartLine size={22} aria-hidden="true" />
        </Link>
        <Link to="/settings" aria-label="設定" className={headerIconLink}>
          <Settings size={22} aria-hidden="true" />
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={css({
          minW: "0",
          w: "100%",
          maxW: "1160px",
          mx: "auto",
          px: { base: "4", md: "6", lg: "8" },
          pt: { base: "4", lg: "8" },
          pb: { base: "calc(104px + env(safe-area-inset-bottom, 0px))", lg: "12" },
          outline: "none",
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
            px: "1",
            pb: "env(safe-area-inset-bottom, 0px)",
            bg: "bg.glass",
            backdropFilter: "saturate(180%) blur(16px)",
            borderTop: "1px solid token(colors.border.subtle)",
          }),
        )}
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
              minH: "64px",
              fontSize: "11px",
              fontWeight: "bold",
              color: "text.secondary",
              textDecoration: "none",
              "& > span:first-child": {
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                w: "52px",
                h: "30px",
                borderRadius: "full",
                transitionProperty: "background-color, transform",
                transitionDuration: "normal",
                transitionTimingFunction: "standard",
              },
              _active: { "& > span:first-child": { transform: "scale(0.92)" } },
              "&[data-status=active]": {
                color: "text.brand",
                "& > span:first-child": { bg: "bg.primary.muted" },
              },
            })}
          >
            <span>
              <Icon size={22} aria-hidden="true" />
            </span>
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
