import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "~/public/components/layout/app-shell";
import { ConfirmProvider } from "~/public/components/ui/confirm";
import { ToastProvider } from "~/public/components/ui/toast";
import { fetchViewer } from "~/server/auth/auth-session";

/** ログイン済みかつホワイトリストに含まれる利用者だけが入れる画面群 */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    const result = await fetchViewer();
    if (result.status === "unauthenticated") {
      throw redirect({ to: "/login", search: { callbackUrl: location.href } });
    }
    if (result.status === "forbidden") {
      throw redirect({ to: "/login", search: { error: "AccessDenied" } });
    }
    return { viewer: result.viewer };
  },
  component: AppLayout,
});

function AppLayout() {
  const { viewer } = Route.useRouteContext();
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AppShell viewer={viewer}>
          <Outlet />
        </AppShell>
      </ConfirmProvider>
    </ToastProvider>
  );
}
