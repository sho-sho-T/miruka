import { ApplicationError, DependencyError, DomainError } from "@contracts/shared-kernel/public";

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

/** AI レビューを書く仕組み（API キー）が設定されていない */
export class HouseholdReviewUnavailableError extends ApplicationError {
  readonly tag = "HouseholdReviewUnavailable" as const;
  constructor() {
    super("AIレビューは、まだ使えるように設定されていません");
  }
}

/** 作成回数の上限・作成中の重複など、いまは作れない */
export class HouseholdReviewLimitError extends DomainError {
  readonly tag = "HouseholdReviewLimit" as const;
}

/** AI サービスの呼び出しに失敗した、または使える内容が返ってこなかった */
export class HouseholdReviewGenerationError extends DependencyError {
  readonly tag = "HouseholdReviewGeneration" as const;
}

export type HouseholdError =
  | HouseholdValidationError
  | HouseholdConflictError
  | HouseholdNotFoundError
  | UnknownHouseholdOperationError
  | HouseholdUnauthorizedError
  | HouseholdReviewUnavailableError
  | HouseholdReviewLimitError
  | HouseholdReviewGenerationError;
