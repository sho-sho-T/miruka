import { HouseholdValidationError, formatDateJa, yearMonthOf } from "@contracts/household-public";
import { err, ok, type Result } from "neverthrow";

/** 実績として登録する日付は今日（Asia/Tokyo）以前であること */
export function ensureNotFutureDate(
  date: string,
  today: string,
): Result<void, HouseholdValidationError> {
  if (date > today) {
    return err(new HouseholdValidationError(`未来の日付（${formatDateJa(date)}）は登録できません`));
  }
  return ok(undefined);
}

/** 実績として登録する年月は今月以前であること */
export function ensureNotFutureMonth(
  month: string,
  today: string,
): Result<void, HouseholdValidationError> {
  if (month > yearMonthOf(today)) {
    return err(new HouseholdValidationError("未来の月の実績は登録できません"));
  }
  return ok(undefined);
}

export function ensureDateInMonth(
  date: string,
  month: string,
): Result<void, HouseholdValidationError> {
  if (yearMonthOf(date) !== month) {
    return err(new HouseholdValidationError(`${date} は ${month} の日付ではありません`));
  }
  return ok(undefined);
}

/** カテゴリ名を比較用に正規化する（前後の空白を除き、全角英数を半角に、英字を小文字に） */
export function normalizeCategoryName(name: string): string {
  return name.trim().normalize("NFKC").toLowerCase();
}

export function ensureUniqueCategoryName(
  name: string,
  existing: readonly { readonly id: string; readonly name: string }[],
  selfId?: string,
): Result<void, HouseholdValidationError> {
  const normalized = normalizeCategoryName(name);
  const duplicated = existing.some(
    (category) => category.id !== selfId && normalizeCategoryName(category.name) === normalized,
  );
  if (duplicated) {
    return err(
      new HouseholdValidationError(`「${name.trim()}」という名前のカテゴリは既にあります`),
    );
  }
  return ok(undefined);
}
