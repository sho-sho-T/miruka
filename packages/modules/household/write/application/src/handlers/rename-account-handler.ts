import {
  HouseholdConflictError,
  HouseholdNotFoundError,
  type HouseholdError,
  type RenameAccountCommand,
} from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import type { HouseholdWriteRepository } from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** 口座の表示名を変更する（口座の追加・削除はできない） */
export class RenameAccountHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: RenameAccountCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);
      const accounts = await this.repository.listAccounts();
      if (!accounts.some((account) => account.id === command.accountId)) {
        return err(new HouseholdNotFoundError("口座が見つかりません"));
      }
      const updated = await this.repository.renameAccount(
        command.accountId,
        command.name.trim(),
        command.expectedVersion,
        stamp.value,
      );
      if (!updated) return err(new HouseholdConflictError([command.accountId]));
      return ok(undefined);
    });
  }
}
