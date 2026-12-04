import { Container } from "@lib/server-di";
import {
  D1HouseholdReadRepository,
  D1HouseholdWriteRepository,
  D1MonthlyReviewRepository,
} from "@modules/household-infra-d1";
import { GeminiReviewWriter, SampleReviewWriter } from "@modules/household-infra-gemini";
import { HouseholdQueryBusImpl, ReviewFactsService } from "@modules/household-read-application";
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

import { config } from "~/config";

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

/**
 * AI 家計レビューを書く仕組み。
 * - GEMINI_API_KEY があれば Gemini
 * - 無ければ、ローカル（APP_ENV=local）ではサンプル、本番では未設定（作成を断る）
 */
root.registerFactory(
  Tokens.reviewGenerator,
  () => {
    const apiKey = config.geminiApiKey;
    if (apiKey) {
      return {
        kind: "gemini" as const,
        writer: new GeminiReviewWriter({ apiKey, model: config.geminiModel }),
      };
    }
    if (config.appEnv === "local") {
      return { kind: "sample" as const, writer: new SampleReviewWriter() };
    }
    return { kind: "none" as const, writer: null };
  },
  "scoped",
);

root.registerFactory(
  Tokens.householdCommandBus,
  (r) => {
    const database = r.resolve(Tokens.database);
    const rawBus = new HouseholdCommandBusImpl(
      new D1HouseholdWriteRepository(database),
      undefined,
      {
        repository: new D1MonthlyReviewRepository(database),
        facts: new ReviewFactsService(new D1HouseholdReadRepository(database)),
        writer: r.resolve(Tokens.reviewGenerator).writer,
      },
    );
    return withCommandMiddleware(rawBus, [loggingCommandMiddleware()]);
  },
  "scoped",
);

root.registerFactory(
  Tokens.householdQueryBus,
  (r) =>
    new HouseholdQueryBusImpl(
      new D1HouseholdReadRepository(r.resolve(Tokens.database)),
      undefined,
      {
        reviewGenerator: r.resolve(Tokens.reviewGenerator).kind,
      },
    ),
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
