import type { HouseholdError, SaveMonthlyMemoCommand } from "@contracts/household-public";
import type { Context } from "@contracts/shared-kernel/server";
import {
  planVersionedChanges,
  type HouseholdWriteRepository,
} from "@modules/household-write-model";
import { err, ok, type ResultAsync } from "neverthrow";

import { fromAsync, stampFrom, type Clock } from "./shared";

/** 月次メモを保存する。本文が空（空白のみ）なら削除する。改行はそのまま保存する */
export class SaveMonthlyMemoHandler {
  constructor(
    private readonly repository: HouseholdWriteRepository,
    private readonly clock: Clock,
  ) {}

  execute(command: SaveMonthlyMemoCommand, context: Context): ResultAsync<void, HouseholdError> {
    return fromAsync(async () => {
      const stamp = stampFrom(context, this.clock);
      if (stamp.isErr()) return err(stamp.error);

      // 改行コードだけを揃え、本文の空白や改行は保持する
      const body = command.body.replace(/\r\n?/g, "\n");
      const value = body.trim() === "" ? null : body;
      const current = await this.repository.findMemoVersions([command.month]);
      const plan = planVersionedChanges(
        [{ key: command.month, value, expectedVersion: command.expectedVersion }],
        current,
      );
      if (plan.isErr()) return err(plan.error);
      await this.repository.applyMemos(plan.value, stamp.value);
      return ok(undefined);
    });
  }
}
