import type { AppError } from "@contracts/shared-kernel/public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import type { Context } from "@contracts/shared-kernel/server";
import type { Container } from "@lib/server-di";
import { setResponseHeader, setResponseStatus } from "@tanstack/react-start/server";
import type { ResultAsync } from "neverthrow";
import type { ZodType, ZodTypeDef } from "zod";

import { getContainer, Tokens } from "../di/index.server";
import type { SessionIdentity } from "../di/tokens.server";

/** 画面に表示できるエラー。メッセージはそのまま利用者に見せる */
export class UserFacingError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UserFacingError";
  }
}

const statusByTag: Record<string, number> = {
  HouseholdValidation: 400,
  HouseholdConflict: 409,
  HouseholdNotFound: 404,
  HouseholdUnauthorized: 401,
  HouseholdReviewUnavailable: 503,
  HouseholdReviewLimit: 429,
  HouseholdReviewGeneration: 502,
};

function toUserFacingError(error: AppError): UserFacingError {
  return new UserFacingError(error.message, statusByTag[error.tag] ?? 500);
}

/** server function の入力を zod で検証し、最初のエラーメッセージを利用者向けに返す */
export function parseInput<T>(schema: ZodType<T, ZodTypeDef, unknown>) {
  return (data: unknown): T => {
    const result = schema.safeParse(data);
    if (!result.success) {
      throw new UserFacingError(
        result.error.issues[0]?.message ?? "入力内容が正しくありません",
        400,
      );
    }
    return result.data;
  };
}

type HandlerArgs<TData> = {
  data: TData;
  ctx: Context;
  identity: SessionIdentity;
  container: Container;
};

/**
 * 認証・認可を通したうえで処理を実行する。
 * すべての家計データの取得・更新はこの関数を経由する。
 */
async function runHandler<TData, TResult>(
  fn: (args: HandlerArgs<TData>) => ResultAsync<TResult, AppError>,
  { data, context }: { data: TData; context: unknown },
): Promise<TResult> {
  // 家計データを共有キャッシュに残さない
  setResponseHeader("Cache-Control", "private, no-store");
  const container = await getContainer(context);
  const identity = await container
    .resolve(Tokens.contextProvider)()
    .match(
      (value) => value,
      (error) => {
        setResponseStatus(error.status);
        throw new UserFacingError(error.message, error.status);
      },
    );
  const ctx = createProtectedContext(identity.userId);
  return fn({ data, ctx, identity, container }).match(
    (result) => result,
    (error) => {
      const userFacing = toUserFacingError(error);
      setResponseStatus(userFacing.status);
      throw userFacing;
    },
  );
}

export function commandHandler<TData, TResult>(
  fn: (args: HandlerArgs<TData>) => ResultAsync<TResult, AppError>,
): (args: { data: TData; context: unknown }) => Promise<TResult> {
  return (args) => runHandler(fn, args);
}

export function queryHandler<TData, TResult>(
  fn: (args: HandlerArgs<TData>) => ResultAsync<TResult, AppError>,
): (args: { data: TData; context: unknown }) => Promise<TResult> {
  return (args) => runHandler(fn, args);
}
