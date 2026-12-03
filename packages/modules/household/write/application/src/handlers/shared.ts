import {
  HouseholdUnauthorizedError,
  todayInTokyo,
  type HouseholdError,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import type { AuditStamp } from "@modules/household-write-model";
import { ResultAsync, err, ok, type Result } from "neverthrow";

export type Clock = () => Date;

/** ログイン済みのコンテキストから登録者・更新者を作る */
export function stampFrom(
  context: Context,
  clock: Clock,
): Result<AuditStamp & { today: string }, HouseholdError> {
  if (context.kind !== "protected") return err(new HouseholdUnauthorizedError());
  const now = clock();
  return ok({ userId: context.userId, at: now.toISOString(), today: todayInTokyo(now) });
}

/** Promise を返す処理を ResultAsync にする。想定外の例外はそのまま投げる */
export function fromAsync<T>(
  fn: () => Promise<Result<T, HouseholdError>>,
): ResultAsync<T, HouseholdError> {
  return new ResultAsync(fn());
}

/** Result の配列のうち最初のエラーを返す */
export function firstError<E>(results: readonly Result<unknown, E>[]): Result<void, E> {
  for (const result of results) {
    if (result.isErr()) return err(result.error);
  }
  return ok(undefined);
}
