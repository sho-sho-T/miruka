import { createPublicContext } from "@contracts/shared-kernel/server";
import { UserCommandType } from "@contracts/user-public";
import type { User, UserRepository } from "@modules/user-write-model";
import { describe, expect, test } from "vitest";

import { EnsureUserHandler } from "./ensure-user-handler";

class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();

  async findBySub(sub: string) {
    return [...this.users.values()].find((u) => u.sub === sub);
  }

  async findByEmail(email: string) {
    return [...this.users.values()].find((u) => u.email === email);
  }

  async save(user: User) {
    this.users.set(user.id, user);
  }
}

const command = (sub: string, email: string) => ({
  commandType: UserCommandType.EnsureUser as const,
  sub,
  email,
});

describe("EnsureUserHandler", () => {
  test("should create a new user when no user matches the sub or email", async () => {
    const repo = new InMemoryUserRepository();
    const handler = new EnsureUserHandler(repo, () => "u-1");

    const result = await handler.execute(
      command("sub-1", " Alice@Example.com "),
      createPublicContext(),
    );

    expect(result.isOk()).toBe(true);
    expect(repo.users.get("u-1")).toEqual({
      id: "u-1",
      sub: "sub-1",
      email: "alice@example.com",
      version: 1,
    });
  });

  test("should link the sub to a pre-registered user with the same email", async () => {
    const repo = new InMemoryUserRepository();
    await repo.save({ id: "u-1", sub: null, email: "alice@example.com", version: 1 });
    const handler = new EnsureUserHandler(repo, () => "unused");

    await handler.execute(command("sub-1", "alice@example.com"), createPublicContext());

    expect(repo.users.size).toBe(1);
    expect(repo.users.get("u-1")).toEqual({
      id: "u-1",
      sub: "sub-1",
      email: "alice@example.com",
      version: 2,
    });
  });

  test("should do nothing when the sub is already linked", async () => {
    const repo = new InMemoryUserRepository();
    const existing: User = { id: "u-1", sub: "sub-1", email: "alice@example.com", version: 2 };
    await repo.save(existing);
    const handler = new EnsureUserHandler(repo, () => "unused");

    await handler.execute(command("sub-1", "alice@example.com"), createPublicContext());

    expect(repo.users.size).toBe(1);
    expect(repo.users.get("u-1")).toBe(existing);
  });
});
