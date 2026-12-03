import { describe, expect, test } from "vitest";

import {
  ensureDateInMonth,
  ensureNotFutureDate,
  ensureNotFutureMonth,
  ensureUniqueCategoryName,
} from "./rules";

describe("ensureNotFutureDate", () => {
  test("今日までは登録でき、明日以降は登録できない", () => {
    expect(ensureNotFutureDate("2026-12-03", "2026-12-03").isOk()).toBe(true);
    expect(ensureNotFutureDate("2026-12-04", "2026-12-03").isErr()).toBe(true);
  });
});

describe("ensureNotFutureMonth", () => {
  test("今月までは登録でき、来月以降は登録できない（年またぎ）", () => {
    expect(ensureNotFutureMonth("2026-12", "2026-12-31").isOk()).toBe(true);
    expect(ensureNotFutureMonth("2027-01", "2026-12-31").isErr()).toBe(true);
  });
});

test("ensureDateInMonth", () => {
  expect(ensureDateInMonth("2026-12-31", "2026-12").isOk()).toBe(true);
  expect(ensureDateInMonth("2027-01-01", "2026-12").isErr()).toBe(true);
});

describe("ensureUniqueCategoryName", () => {
  const existing = [
    { id: "food", name: "食費" },
    { id: "pet", name: "Pet" },
  ];

  test("同じ名前（空白・全角半角・大文字小文字の違いを無視）は重複", () => {
    expect(ensureUniqueCategoryName(" 食費 ", existing).isErr()).toBe(true);
    expect(ensureUniqueCategoryName("ｐｅｔ", existing).isErr()).toBe(true);
  });

  test("自分自身の名前は重複扱いしない", () => {
    expect(ensureUniqueCategoryName("食費", existing, "food").isOk()).toBe(true);
  });

  test("新しい名前は登録できる", () => {
    expect(ensureUniqueCategoryName("ペット", existing).isOk()).toBe(true);
  });
});
