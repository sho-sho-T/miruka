import { HouseholdConflictError, HouseholdValidationError } from "@contracts/household-public";
import { err, ok, type Result } from "neverthrow";

/** 画面から送られる1件分の変更。value が null なら「未入力に戻す（削除）」 */
export interface VersionedChange<TValue> {
  readonly key: string;
  readonly value: TValue | null;
  /** 画面が読み込んだ時点の version。読み込んだ時点で未入力だったなら null */
  readonly expectedVersion: number | null;
}

export type PlannedOperation<TValue> =
  | {
      readonly kind: "insert";
      readonly key: string;
      readonly value: TValue;
      readonly version: 1;
    }
  | {
      readonly kind: "update";
      readonly key: string;
      readonly value: TValue;
      readonly version: number;
    }
  | { readonly kind: "delete"; readonly key: string };

/**
 * 変更を、現在の DB の version と突き合わせて実行計画にする（楽観ロック）。
 *
 * - 1件でも version が食い違えば、何も保存せず HouseholdConflictError を返す
 * - 未入力のまま（value が null で現在も無い）なら何もしない
 * - 同じキーが2回以上含まれていたら入力エラー
 */
export function planVersionedChanges<TValue>(
  changes: readonly VersionedChange<TValue>[],
  currentVersions: ReadonlyMap<string, number>,
): Result<PlannedOperation<TValue>[], HouseholdConflictError | HouseholdValidationError> {
  const seen = new Set<string>();
  for (const change of changes) {
    if (seen.has(change.key)) {
      return err(new HouseholdValidationError(`同じ項目が重複しています: ${change.key}`));
    }
    seen.add(change.key);
  }

  const conflicts = changes
    .filter((change) => (currentVersions.get(change.key) ?? null) !== change.expectedVersion)
    .map((change) => change.key);
  if (conflicts.length > 0) {
    return err(new HouseholdConflictError(conflicts));
  }

  const operations: PlannedOperation<TValue>[] = [];
  for (const change of changes) {
    const current = currentVersions.get(change.key);
    if (change.value === null) {
      if (current !== undefined) operations.push({ kind: "delete", key: change.key });
      continue;
    }
    operations.push(
      current === undefined
        ? { kind: "insert", key: change.key, value: change.value, version: 1 }
        : { kind: "update", key: change.key, value: change.value, version: current + 1 },
    );
  }
  return ok(operations);
}
