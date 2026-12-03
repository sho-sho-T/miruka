import { QueryClient, QueryClientProvider, dehydrate, hydrate } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { RouteError } from "./public/components/ui/full-page-message";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000 },
    },
  });

  return createRouter({
    routeTree,
    defaultPreload: "intent",
    scrollRestoration: true,
    defaultErrorComponent: RouteError,
    context: { queryClient, viewer: null },
    dehydrate: () => ({
      queryClientState: dehydrate(queryClient) as any,
    }),
    hydrate: (dehydrated) => {
      hydrate(queryClient, dehydrated.queryClientState);
    },
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
