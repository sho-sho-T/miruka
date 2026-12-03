import {
  HouseholdConflictError,
  HouseholdNotFoundError,
  HouseholdValidationError,
  type CreateCategoryCommand,
  type HouseholdError,
  type ReorderCategoriesCommand,
  type UpdateCategoryCommand,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  ensureUniqueCategoryName,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** カテゴリを末尾に追加する */
export class CreateCategoryHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
    private readonly generateId: () => string = uuidv7,
  ) {}

  execute(command: CreateCategoryCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const categories = await this.repository.listCategories();
      const unique = ensureUniqueCategoryName(command.name, categories);
      if (unique.isErr()) return err(unique.error);
      const maxOrder = Math.max(0, ...categories.map((category) => category.sortOrder));
      await this.repository.insertCategory(
        {
          id: this.generateId(),
          name: command.name.trim(),
          sortOrder: maxOrder + 1,
          isActive: true,
          version: 1,
        },
        stamp.value,
      );
      return ok(undefined);
    });
  }
}

/**
 * カテゴリの名称変更・有効/無効の切り替え。
 * 削除はできない（無効化しても過去の金額は残り、集計にも含まれる）。
 */
export class UpdateCategoryHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: UpdateCategoryCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const categories = await this.repository.listCategories();
      const target = categories.find((category) => category.id === command.categoryId);
      if (!target) return err(new HouseholdNotFoundError("カテゴリが見つかりません"));
      if (target.version !== command.expectedVersion) {
        return err(new HouseholdConflictError([command.categoryId]));
      }
      if (command.name !== undefined) {
        const unique = ensureUniqueCategoryName(command.name, categories, target.id);
        if (unique.isErr()) return err(unique.error);
      }
      const updated = await this.repository.updateCategory(
        {
          ...target,
          name: command.name?.trim() ?? target.name,
          isActive: command.isActive ?? target.isActive,
          version: target.version + 1,
        },
        command.expectedVersion,
        stamp.value,
      );
      if (!updated) return err(new HouseholdConflictError([command.categoryId]));
      return ok(undefined);
    });
  }
}

/** 表示順の変更。すべてのカテゴリ ID を新しい順番で受け取る */
export class ReorderCategoriesHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: ReorderCategoriesCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const categories = await this.repository.listCategories();
      const ids = new Set(command.categoryIds);
      if (ids.size !== command.categoryIds.length) {
        return err(new HouseholdValidationError("カテゴリが重複しています"));
      }
      const sameSet =
        ids.size === categories.length && categories.every((category) => ids.has(category.id));
      if (!sameSet) {
        // 読み込んだ後にカテゴリが追加された
        return err(new HouseholdConflictError(command.categoryIds));
      }
      await this.repository.updateCategorySortOrders(
        command.categoryIds.map((id, index) => ({ id, sortOrder: index + 1 })),
        stamp.value,
      );
      return ok(undefined);
    });
  }
}
