import type { Context } from "@contracts/shared-kernel/server";
import type { EnsureUserCommand } from "@contracts/user-public";
import type { UserError } from "@contracts/user-public";
import {
  createUser,
  linkUserSub,
  updateUserProfile,
  type UserRepository,
} from "@modules/user-write-model";
import { ResultAsync } from "neverthrow";
import { v7 as uuidv7 } from "uuid";

/**
 * ログインしたアカウントに対応するアプリのユーザーを用意する。
 * - sub で既に紐づいていれば、メールアドレス・表示名の変更だけを反映する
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
        const email = command.email.trim().toLowerCase();
        const linked = await this.repository.findBySub(command.sub);
        if (linked) {
          const updated = updateUserProfile(linked, email, command.name);
          if (updated !== linked) await this.repository.save(updated);
          return;
        }
        const registered = await this.repository.findByEmail(email);
        if (registered) {
          if (registered.sub === null) {
            const withSub = linkUserSub(registered, command.sub);
            await this.repository.save(updateUserProfile(withSub, email, command.name));
          }
          return;
        }
        const { state } = createUser(this.generateId(), command.sub, email, command.name ?? null);
        await this.repository.save(state);
      })(),
    );
  }
}
