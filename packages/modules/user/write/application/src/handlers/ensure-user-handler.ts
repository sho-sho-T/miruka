import type { Context } from "@contracts/shared-kernel/server";
import type { EnsureUserCommand } from "@contracts/user-public";
import type { UserError } from "@contracts/user-public";
import { createUser, linkUserSub, type UserRepository } from "@modules/user-write-model";
import { ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

/**
 * ログインしたアカウントに対応するアプリのユーザーを用意する。
 * - sub で既に紐づいていれば何もしない
 * - 同じメールアドレスのユーザーが sub 未設定で存在すれば（seed など）sub を紐づける
 * - どちらも無ければ新規作成する
 */
export class EnsureUserHandler {
  constructor(
    private readonly repository: UserRepository,
    private readonly generateId: () => string = uuidv7,
  ) {}

  execute(command: EnsureUserCommand, _context: Context): ResultAsync<void, UserError> {
    return ResultAsync.fromSafePromise(
      (async () => {
        if (await this.repository.findBySub(command.sub)) return;
        const email = command.email.trim().toLowerCase();
        const registered = await this.repository.findByEmail(email);
        if (registered) {
          if (registered.sub === null) {
            await this.repository.save(linkUserSub(registered, command.sub));
          }
          return;
        }
        const { state } = createUser(this.generateId(), command.sub, email);
        await this.repository.save(state);
      })(),
    );
  }
}
