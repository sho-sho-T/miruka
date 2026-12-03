import {
  HouseholdValidationError,
  type HouseholdError,
  type SaveAccountBalancesCommand,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  balanceKey,
  ensureNotFutureDate,
  planVersionedChanges,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { firstError, fromAsync, stampFrom, type Clock } from "./shared";

/** 口座残高をまとめて登録・更新・削除する（口座×記録日につき1件） */
export class SaveAccountBalancesHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(
    command: SaveAccountBalancesCommand,
    context: Context,
  ): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const valid = firstError(
        command.entries.map((entry) => ensureNotFutureDate(entry.date, stamp.value.today)),
      );
      if (valid.isErr()) return err(valid.error);

      const accounts = await this.repository.listAccounts();
      const known = new Set(accounts.map((account) => account.id));
      if (command.entries.some((entry) => !known.has(entry.accountId))) {
        return err(new HouseholdValidationError("存在しない口座が含まれています"));
      }

      const changes = command.entries.map((entry) => ({
        key: balanceKey(entry.accountId, entry.date),
        value: entry.amount,
        expectedVersion: entry.expectedVersion,
      }));
      const current = await this.repository.findBalanceVersions(changes.map((c) => c.key));
      const plan = planVersionedChanges(changes, current);
      if (plan.isErr()) return err(plan.error);
      await this.repository.applyBalances(plan.value, stamp.value);
      return ok(undefined);
    });
  }
}
