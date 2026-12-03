import { Outlet, createFileRoute } from "@tanstack/react-router";

import { ToastProvider } from "~/public/components/ui/toast";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  );
}
