import { describe, expect, test } from "vitest";

import { canSignIn, isAllowedEmail, parseAllowedEmails, parseDisplayNames } from "./allowlist";

describe("parseAllowedEmails / isAllowedEmail", () => {
  const allowed = parseAllowedEmails(" Husband@Example.com, wife@example.com ,,");

  test("ホワイトリストのメールアドレスは大文字小文字・空白を無視して許可する", () => {
    expect(isAllowedEmail("husband@example.com", allowed)).toBe(true);
    expect(isAllowedEmail("WIFE@example.com", allowed)).toBe(true);
  });

  test("ホワイトリストに無いメールアドレスは拒否する", () => {
    expect(isAllowedEmail("stranger@example.com", allowed)).toBe(false);
    expect(isAllowedEmail("", allowed)).toBe(false);
    expect(isAllowedEmail(undefined, allowed)).toBe(false);
  });

  test("ホワイトリストが未設定なら誰も許可しない", () => {
    expect(isAllowedEmail("husband@example.com", parseAllowedEmails(undefined))).toBe(false);
    expect(isAllowedEmail("husband@example.com", parseAllowedEmails(""))).toBe(false);
  });

  test("ホワイトリストから削除されたメールアドレスは拒否される", () => {
    const before = parseAllowedEmails("a@example.com,b@example.com");
    const after = parseAllowedEmails("a@example.com");
    expect(isAllowedEmail("b@example.com", before)).toBe(true);
    expect(isAllowedEmail("b@example.com", after)).toBe(false);
  });
});

describe("canSignIn", () => {
  const allowed = parseAllowedEmails("husband@example.com");

  test("確認済みのホワイトリストのメールアドレスならログインできる", () => {
    expect(canSignIn({ email: "husband@example.com", email_verified: true }, allowed)).toBe(true);
  });

  test("Google でメールアドレスが未確認ならログインできない", () => {
    expect(canSignIn({ email: "husband@example.com", email_verified: false }, allowed)).toBe(false);
    expect(canSignIn({ email: "husband@example.com" }, allowed)).toBe(false);
  });

  test("ホワイトリスト外はログインできない", () => {
    expect(canSignIn({ email: "other@example.com", email_verified: true }, allowed)).toBe(false);
    expect(canSignIn(undefined, allowed)).toBe(false);
  });
});

test("parseDisplayNames", () => {
  const names = parseDisplayNames(
    "Husband@example.com:たろう, wife@example.com : はなこ ,broken",
  );
  expect(names.get("husband@example.com")).toBe("たろう");
  expect(names.get("wife@example.com")).toBe("はなこ");
  expect(names.size).toBe(2);
});
