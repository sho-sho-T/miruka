import { describe, expect, test } from "vitest";

import { planVersionedChanges } from "./versioned";

describe("planVersionedChanges", () => {
  test("未入力の項目は insert、既存の項目は version を上げて update", () => {
    const result = planVersionedChanges(
      [
        { key: "2026-12-01", value: 5200, expectedVersion: null },
        { key: "2026-12-02", value: 0, expectedVersion: 3 },
      ],
      new Map([["2026-12-02", 3]]),
    );

    expect(result._unsafeUnwrap()).toEqual([
      { kind: "insert", key: "2026-12-01", value: 5200, version: 1 },
      { kind: "update", key: "2026-12-02", value: 0, version: 4 },
    ]);
  });

  test("0円は未入力（null）と区別して保存される", () => {
    const result = planVersionedChanges(
      [{ key: "2026-12-02", value: 0, expectedVersion: null }],
      new Map(),
    );
    expect(result._unsafeUnwrap()).toEqual([
      { kind: "insert", key: "2026-12-02", value: 0, version: 1 },
    ]);
  });

  test("null は既存なら削除し、もともと未入力なら何もしない", () => {
    const result = planVersionedChanges(
      [
        { key: "a", value: null, expectedVersion: 2 },
        { key: "b", value: null, expectedVersion: null },
      ],
      new Map([["a", 2]]),
    );
    expect(result._unsafeUnwrap()).toEqual([{ kind: "delete", key: "a" }]);
  });

  test("相手が先に更新していたら（version 不一致）全件保存しない", () => {
    const result = planVersionedChanges(
      [
        { key: "a", value: 100, expectedVersion: null },
        { key: "b", value: 200, expectedVersion: 1 },
      ],
      new Map([
        ["a", 1],
        ["b", 1],
      ]),
    );
    const error = result._unsafeUnwrapErr();
    expect(error.tag).toBe("HouseholdConflict");
    expect("keys" in error && error.keys).toEqual(["a"]);
  });

  test("相手が削除していた場合も競合になる", () => {
    const result = planVersionedChanges([{ key: "a", value: 100, expectedVersion: 2 }], new Map());
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdConflict");
  });

  test("同じキーが重複していたら入力エラー", () => {
    const result = planVersionedChanges(
      [
        { key: "a", value: 1, expectedVersion: null },
        { key: "a", value: 2, expectedVersion: null },
      ],
      new Map(),
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });
});
