import type { AggregateRoot } from "@contracts/shared-kernel/public";
import type { UserCreatedEvent } from "@contracts/user-public";
import type { CommandResult } from "@modules/shared-kernel-write-model";

export interface User extends AggregateRoot<string> {
  /** seed などでメールアドレスだけ登録された場合は null。初回ログイン時に Google の sub を紐づける */
  readonly sub: string | null;
  readonly email: string;
  /** 表示名。未設定なら null */
  readonly name: string | null;
}

export function createUser(
  id: string,
  sub: string,
  email: string,
  name: string | null = null,
): CommandResult<User, UserCreatedEvent> {
  const state: User = { id, sub, email, name, version: 1 };
  const events: UserCreatedEvent[] = [
    {
      eventType: "UserCreated",
      occurredAt: new Date().toISOString(),
      schemaVersion: 1,
      aggregateVersion: 1,
      userId: id,
      sub,
      email,
    },
  ];
  return { state, events };
}

export function linkUserSub(user: User, sub: string): User {
  return { ...user, sub, version: user.version + 1 };
}

/**
 * ログインのたびに、Google 側で変わったメールアドレスや設定された表示名を反映する。
 * 変更が無ければ同じオブジェクトを返す。
 */
export function updateUserProfile(user: User, email: string, name: string | undefined): User {
  const nextName = name ?? user.name;
  if (user.email === email && user.name === nextName) return user;
  return { ...user, email, name: nextName, version: user.version + 1 };
}
