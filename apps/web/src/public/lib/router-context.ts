import type { QueryClient } from "@tanstack/react-query";

import type { ViewerResult } from "~/server/auth/auth-session";

export interface RouterContext {
  queryClient: QueryClient;
  viewer: ViewerResult | null;
}
