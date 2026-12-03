import type { HouseholdError, SaveDailyExpensesCommand } from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  ensureDateInMonth,
  ensureNotFutureDate,
  planVersionedChanges,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { firstError, fromAsync, stampFrom, type Clock } from "./shared";

/** 日別支出をまとめて登録・更新・削除する（1日につき1件の合計金額） */
export class SaveDailyExpensesHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: SaveDailyExpensesCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const valid = firstError(
        command.entries.flatMap((entry) => [
          ensureDateInMonth(entry.date, command.month),
          ensureNotFutureDate(entry.date, stamp.value.today),
        ]),
      );
      if (valid.isErr()) return err(valid.error);

      const dates = command.entries.map((entry) => entry.date);
      const current = await this.repository.findDailyExpenseVersions(dates);
      const plan = planVersionedChanges(
        command.entries.map((entry) => ({
          key: entry.date,
          value: entry.amount,
          expectedVersion: entry.expectedVersion,
        })),
        current,
      );
      if (plan.isErr()) return err(plan.error);
      await this.repository.applyDailyExpenses(plan.value, stamp.value);
      return ok(undefined);
    });
  }
}
