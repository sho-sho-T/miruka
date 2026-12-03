import { Container } from "@lib/server-di";
import { D1HouseholdReadRepository, D1HouseholdWriteRepository } from "@modules/household-infra-d1";
import { HouseholdQueryBusImpl } from "@modules/household-read-application";
import { HouseholdCommandBusImpl } from "@modules/household-write-application";
import {
  loggingCommandMiddleware,
  withCommandMiddleware,
} from "@modules/shared-kernel-write-application";
import { D1UserRepository } from "@modules/user-infra-d1";
import { EnsureUserHandler, UserCommandBusImpl } from "@modules/user-write-application";
import { createD1Database } from "@platform/db-d1";
import { getRequest } from "@tanstack/react-start/server";
import { ResultAsync } from "neverthrow";

import { AuthError, resolveIdentity } from "../auth/identity.server";
import { type AppEnv, getCloudflareEnv } from "../platform/cloudflare.server";
import { Tokens } from "./tokens.server";

const root = new Container();

root.registerFactory(
  Tokens.userCommandBus,
  (r) => {
    const repo = new D1UserRepository(r.resolve(Tokens.database));
    const rawBus = new UserCommandBusImpl(new EnsureUserHandler(repo));
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware()]);
  },
  "scoped",
);

root.registerFactory(
  Tokens.householdCommandBus,
  (r) => {
    const rawBus = new HouseholdCommandBusImpl(
      new D1HouseholdWriteRepository(r.resolve(Tokens.database)),
    );
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware()]);
  },
  "scoped",
);

root.registerFactory(
  Tokens.householdQueryBus,
  (r) => new HouseholdQueryBusImpl(new D1HouseholdReadRepository(r.resolve(Tokens.database))),
  "scoped",
);

/**
 * リクエストのログインユーザーを解決する。
 * 未ログインなら 401、ホワイトリスト外なら 403 の AuthError。
 */
root.registerFactory(
  Tokens.contextProvider,
  (r) => () =>
    ResultAsync.fromPromise(
      (async () => {
        const result = await resolveIdentity(getRequest(), r.resolve(Tokens.database));
        if (result.status === "unauthenticated") throw new AuthError(401);
        if (result.status === "forbidden") throw new AuthError(403);
        return result.identity;
      })(),
      (e) => {
        if (e instanceof AuthError) return e;
        throw e;
      },
    ),
  "transient",
);

export function createRequestScope(env: AppEnv): Container {
  const scope = root.createScope();
  scope.registerValue(Tokens.env, env);
  scope.registerValue(Tokens.database, createD1Database(env.DB));
  return scope;
}

export async function getContainer(serverContext: unknown): Promise<Container> {
  const env = getCloudflareEnv(serverContext);
  return createRequestScope(env);
}
