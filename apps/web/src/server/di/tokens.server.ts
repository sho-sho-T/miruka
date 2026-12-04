import type { ReviewGeneratorKind } from "@contracts/household-public";
import type { HouseholdCommandBus, HouseholdQueryBus } from "@contracts/household-server";
import type { UserCommandBus } from "@contracts/user-server";
import { token } from "@lib/server-di";
import type { ReviewWriter } from "@modules/household-write-model";
import type { AppDatabase } from "@platform/db-d1";
import type { ResultAsync } from "neverthrow";

import type { AuthError, Identity } from "../auth/identity.server";
import type { AppEnv } from "../platform/cloudflare.server";

export type SessionIdentity = Identity;

export const Tokens = {
  env: token<AppEnv>("AppEnv"),
  database: token<AppDatabase>("AppDatabase"),
  contextProvider: token<() => ResultAsync<SessionIdentity, AuthError>>("ContextProvider"),
  userCommandBus: token<UserCommandBus>("UserCommandBus"),
  householdCommandBus: token<HouseholdCommandBus>("HouseholdCommandBus"),
  householdQueryBus: token<HouseholdQueryBus>("HouseholdQueryBus"),
  /** AI 家計レビューを書く仕組み。writer が null なら未設定 */
  reviewGenerator: token<{ kind: ReviewGeneratorKind; writer: ReviewWriter | null }>(
    "ReviewGenerator",
  ),
} as const;
