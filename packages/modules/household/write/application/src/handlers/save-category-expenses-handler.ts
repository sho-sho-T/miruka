import {
  HouseholdValidationError,
  type HouseholdError,
  type SaveCategoryExpensesCommand,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  ensureNotFutureMonth,
  planVersionedChanges,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** 月別カテゴリ支出をまとめて登録・更新・削除する（年月×カテゴリにつき1件） */
export class SaveCategoryExpensesHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(
    command: SaveCategoryExpensesCommand,
    context: Context,
  ): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const month = ensureNotFutureMonth(command.month, stamp.value.today);
      if (month.isErr()) return err(month.error);

      const categories = await this.repository.listCategories();
      const known = new Set(categories.map((category) => category.id));
      const unknown = command.entries.find((entry) => !known.has(entry.categoryId));
      if (unknown) {
        return err(new HouseholdValidationError("存在しないカテゴリが含まれています"));
      }

      const ids = command.entries.map((entry) => entry.categoryId);
      const current = await this.repository.findCategoryExpenseVersions(command.month, ids);
      const plan = planVersionedChanges(
        command.entries.map((entry) => ({
          key: entry.categoryId,
          value: entry.amount,
          expectedVersion: entry.expectedVersion,
        })),
        current,
      );
      if (plan.isErr()) return err(plan.error);
      await this.repository.applyCategoryExpenses(command.month, plan.value, stamp.value);
      return ok(undefined);
    });
  }
}
