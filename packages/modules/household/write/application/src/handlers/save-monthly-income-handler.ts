import type { HouseholdError, SaveMonthlyIncomeCommand } from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  ensureNotFutureMonth,
  planVersionedChanges,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** 共通口座への月間入金合計を登録・更新・削除する（1か月につき1件） */
export class SaveMonthlyIncomeHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: SaveMonthlyIncomeCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const month = ensureNotFutureMonth(command.month, stamp.value.today);
      if (month.isErr()) return err(month.error);

      const current = await this.repository.findIncomeVersions([command.month]);
      const plan = planVersionedChanges(
        [{ key: command.month, value: command.amount, expectedVersion: command.expectedVersion }],
        current,
      );
      if (plan.isErr()) return err(plan.error);
      await this.repository.applyIncomes(plan.value, stamp.value);
      return ok(undefined);
    });
  }
}
