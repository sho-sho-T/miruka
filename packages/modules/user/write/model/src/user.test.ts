import { describe, expect, test } from "vitest";

import { createUser, linkUserSub, updateUserProfile } from "./user";

describe("createUser", () => {
  test("returns state with correct properties", () => {
    const { state } = createUser("u-1", "sub-abc", "alice@example.com");

    expect(state).toEqual({
      id: "u-1",
      sub: "sub-abc",
      email: "alice@example.com",
      name: null,
      version: 1,
    });
  });

  test("returns a UserCreatedEvent", () => {
    const { events } = createUser("u-1", "sub-abc", "alice@example.com");

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual(
      expect.objectContaining({
        eventType: "UserCreated",
        schemaVersion: 1,
        aggregateVersion: 1,
        userId: "u-1",
        sub: "sub-abc",
        email: "alice@example.com",
      }),
    );
    expect(typeof events[0]!.occurredAt).toBe("string");
  });
});

describe("linkUserSub", () => {
  test("links the sub to a pre-registered user and bumps the version", () => {
    const registered = { id: "u-1", sub: null, email: "alice@example.com", name: null, version: 1 };

    expect(linkUserSub(registered, "sub-abc")).toEqual({
      id: "u-1",
      sub: "sub-abc",
      email: "alice@example.com",
      name: null,
      version: 2,
    });
  });
});

describe("updateUserProfile", () => {
  const user = { id: "u-1", sub: "s", email: "a@example.com", name: "あ", version: 3 };

  test("メールアドレスや表示名が変わっていれば更新する", () => {
    expect(updateUserProfile(user, "b@example.com", "たろう")).toEqual({
      ...user,
      email: "b@example.com",
      name: "たろう",
      version: 4,
    });
  });

  test("表示名の指定が無ければ既存の表示名を保つ", () => {
    expect(updateUserProfile(user, "a@example.com", undefined)).toBe(user);
  });
});
