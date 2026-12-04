import { commandSchema } from "@contracts/shared-kernel/public";
import { z } from "zod";

import {
  ACCOUNT_NAME_MAX_LENGTH,
  AmountSchema,
  CATEGORY_NAME_MAX_LENGTH,
  DateSchema,
  ExpectedVersionSchema,
  MEMO_MAX_LENGTH,
  YearMonthSchema,
} from "./schemas";

export enum HouseholdCommandType {
  SaveDailyExpenses = "SaveDailyExpenses",
  SaveCategoryExpenses = "SaveCategoryExpenses",
  SaveMonthlyIncome = "SaveMonthlyIncome",
  SaveAccountBalances = "SaveAccountBalances",
  SaveMonthlyMemo = "SaveMonthlyMemo",
  CreateCategory = "CreateCategory",
  UpdateCategory = "UpdateCategory",
  ReorderCategories = "ReorderCategories",
  RenameAccount = "RenameAccount",
  GenerateMonthlyReview = "GenerateMonthlyReview",
}

/** amount が null のエントリは「未入力に戻す（削除）」を意味する */
const nullableAmount = AmountSchema.nullable();

const MAX_BULK_ENTRIES = 62;

export const SaveDailyExpensesCommandSchema = commandSchema(
  HouseholdCommandType.SaveDailyExpenses,
).extend({
  month: YearMonthSchema,
  entries: z
    .array(
      z.object({
        date: DateSchema,
        amount: nullableAmount,
        expectedVersion: ExpectedVersionSchema,
      }),
    )
    .min(1)
    .max(MAX_BULK_ENTRIES),
});
export type SaveDailyExpensesCommand = z.infer<typeof SaveDailyExpensesCommandSchema>;

export const SaveCategoryExpensesCommandSchema = commandSchema(
  HouseholdCommandType.SaveCategoryExpenses,
).extend({
  month: YearMonthSchema,
  entries: z
    .array(
      z.object({
        categoryId: z.string().min(1).max(64),
        amount: nullableAmount,
        expectedVersion: ExpectedVersionSchema,
      }),
    )
    .min(1)
    .max(200),
});
export type SaveCategoryExpensesCommand = z.infer<typeof SaveCategoryExpensesCommandSchema>;

export const SaveMonthlyIncomeCommandSchema = commandSchema(
  HouseholdCommandType.SaveMonthlyIncome,
).extend({
  month: YearMonthSchema,
  amount: nullableAmount,
  expectedVersion: ExpectedVersionSchema,
});
export type SaveMonthlyIncomeCommand = z.infer<typeof SaveMonthlyIncomeCommandSchema>;

export const SaveAccountBalancesCommandSchema = commandSchema(
  HouseholdCommandType.SaveAccountBalances,
).extend({
  entries: z
    .array(
      z.object({
        accountId: z.string().min(1).max(64),
        date: DateSchema,
        amount: nullableAmount,
        expectedVersion: ExpectedVersionSchema,
      }),
    )
    .min(1)
    .max(MAX_BULK_ENTRIES),
});
export type SaveAccountBalancesCommand = z.infer<typeof SaveAccountBalancesCommandSchema>;

/** body が空文字のときはメモを削除する */
export const SaveMonthlyMemoCommandSchema = commandSchema(
  HouseholdCommandType.SaveMonthlyMemo,
).extend({
  month: YearMonthSchema,
  body: z.string().max(MEMO_MAX_LENGTH, `メモは${MEMO_MAX_LENGTH}文字以内で入力してください`),
  expectedVersion: ExpectedVersionSchema,
});
export type SaveMonthlyMemoCommand = z.infer<typeof SaveMonthlyMemoCommandSchema>;

const CategoryNameSchema = z
  .string()
  .trim()
  .min(1, "カテゴリ名を入力してください")
  .max(CATEGORY_NAME_MAX_LENGTH, `カテゴリ名は${CATEGORY_NAME_MAX_LENGTH}文字以内にしてください`);

export const CreateCategoryCommandSchema = commandSchema(
  HouseholdCommandType.CreateCategory,
).extend({
  name: CategoryNameSchema,
});
export type CreateCategoryCommand = z.infer<typeof CreateCategoryCommandSchema>;

export const UpdateCategoryCommandSchema = commandSchema(
  HouseholdCommandType.UpdateCategory,
).extend({
  categoryId: z.string().min(1).max(64),
  name: CategoryNameSchema.optional(),
  isActive: z.boolean().optional(),
  expectedVersion: z.number().int().positive(),
});
export type UpdateCategoryCommand = z.infer<typeof UpdateCategoryCommandSchema>;

export const ReorderCategoriesCommandSchema = commandSchema(
  HouseholdCommandType.ReorderCategories,
).extend({
  categoryIds: z.array(z.string().min(1).max(64)).min(1).max(200),
});
export type ReorderCategoriesCommand = z.infer<typeof ReorderCategoriesCommandSchema>;

export const RenameAccountCommandSchema = commandSchema(HouseholdCommandType.RenameAccount).extend({
  accountId: z.string().min(1).max(64),
  name: z
    .string()
    .trim()
    .min(1, "口座名を入力してください")
    .max(ACCOUNT_NAME_MAX_LENGTH, `口座名は${ACCOUNT_NAME_MAX_LENGTH}文字以内にしてください`),
  expectedVersion: z.number().int().positive(),
});
export type RenameAccountCommand = z.infer<typeof RenameAccountCommandSchema>;

/**
 * その月の AI 家計レビューを作る（既にあれば置き換える）。
 * 材料はサーバーが DB から集めるため、画面からは対象月だけを送る。
 */
export const GenerateMonthlyReviewCommandSchema = commandSchema(
  HouseholdCommandType.GenerateMonthlyReview,
).extend({
  month: YearMonthSchema,
});
export type GenerateMonthlyReviewCommand = z.infer<typeof GenerateMonthlyReviewCommandSchema>;

export const HouseholdCommandSchema = z.discriminatedUnion("commandType", [
  SaveDailyExpensesCommandSchema,
  SaveCategoryExpensesCommandSchema,
  SaveMonthlyIncomeCommandSchema,
  SaveAccountBalancesCommandSchema,
  SaveMonthlyMemoCommandSchema,
  CreateCategoryCommandSchema,
  UpdateCategoryCommandSchema,
  ReorderCategoriesCommandSchema,
  RenameAccountCommandSchema,
  GenerateMonthlyReviewCommandSchema,
]);
export type HouseholdCommand = z.infer<typeof HouseholdCommandSchema>;
