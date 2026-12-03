import type { UserCommandBus } from "@contracts/user-server";
import { token } from "@lib/server-di";
import type { AppDatabase } from "@platform/db-d1";
import type { ResultAsync } from "neverthrow";

import type { AppEnv } from "../platform/cloudflare.server";

export interface SessionIdentity {
  readonly userId: string;
}

export const Tokens = {
  env: token<AppEnv>("AppEnv"),
  database: token<AppDatabase>("AppDatabase"),
  contextProvider: token<() => ResultAsync<SessionIdentity, Error>>("ContextProvider"),
  userCommandBus: token<UserCommandBus>("UserCommandBus"),
} as const;
