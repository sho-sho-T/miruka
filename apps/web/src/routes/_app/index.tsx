import { createFileRoute } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

import { EmptyState, Screen } from "~/public/components/ui/primitives";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "miruka" }] }),
  component: Home,
});

function Home() {
  const { session } = Route.useRouteContext();

  return (
    <Screen>
      <header className={css({ display: "flex", alignItems: "center", minH: "56px" })}>
        <h1
          className={css({
            fontSize: "2xl",
            fontWeight: "bold",
            letterSpacing: "-0.02em",
            color: "text.primary",
          })}
        >
          miruka
        </h1>
      </header>

      <EmptyState icon={Sparkles} tone="brand" title="開発を始めましょう">
        {session?.user?.email} としてログインしています。
        <br />
        apps/web/src/routes/_app/index.tsx を編集してください。
      </EmptyState>
    </Screen>
  );
}
