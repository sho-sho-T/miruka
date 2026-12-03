import { Container } from "@lib/server-di";
import {
  loggingCommandMiddleware,
  withCommandMiddleware,
} from "@modules/shared-kernel-write-application";
import { D1UserRepository } from "@modules/user-infra-d1";
import { EnsureUserHandler, UserCommandBusImpl } from "@modules/user-write-application";
import { createD1Database } from "@platform/db-d1";
import { ResultAsync } from "neverthrow";

import { getSessionEmail } from "../auth/session.server";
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

/** ログインユーザーのメールアドレスから、アプリのユーザーを解決する */
root.registerFactory(
  Tokens.contextProvider,
  (r) => () =>
    ResultAsync.fromPromise(
      (async () => {
        const email = await getSessionEmail();
        const user = await new D1UserRepository(r.resolve(Tokens.database)).findByEmail(email);
        if (!user) throw new Error("Unauthorized: user not found");
        return { userId: user.id };
      })(),
      (e) => (e instanceof Error ? e : new Error(String(e))),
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
