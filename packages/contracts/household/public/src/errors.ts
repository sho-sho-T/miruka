import { ApplicationError, DomainError } from "@contracts/shared-kernel/public";

/** 入力ルール違反（未来日付・対象月外の日付・存在しないカテゴリなど） */
export class HouseholdValidationError extends DomainError {
  readonly tag = "HouseholdValidation" as const;
}

/** 読み込んだ後に相手が同じデータを更新していた */
export class HouseholdConflictError extends DomainError {
  readonly tag = "HouseholdConflict" as const;
  constructor(readonly keys: readonly string[]) {
    super(
      "ほかの人が先に更新しました。画面を再読み込みして、最新の内容を確認してから保存してください",
    );
  }
}

export class HouseholdNotFoundError extends DomainError {
  readonly tag = "HouseholdNotFound" as const;
}

export class UnknownHouseholdOperationError extends ApplicationError {
  readonly tag = "UnknownHouseholdOperation" as const;
  constructor(readonly operation: string) {
    super(`Unknown operation: ${operation}`);
  }
}

export class HouseholdUnauthorizedError extends ApplicationError {
  readonly tag = "HouseholdUnauthorized" as const;
  constructor() {
    super("ログインが必要です");
  }
}

export type HouseholdError =
  | HouseholdValidationError
  | HouseholdConflictError
  | HouseholdNotFoundError
  | UnknownHouseholdOperationError
  | HouseholdUnauthorizedError;
