import { describe, expect, test } from "vitest";

import { computeLatestBalances, computeMonthEndBalances } from "./balances";

const accounts = [{ id: "main" }, { id: "savings" }];

describe("computeMonthEndBalances", () => {
  test("月末日の記録から合計と前月末からの増減を算出する（年またぎ）", () => {
    const result = computeMonthEndBalances({
      months: ["2026-12", "2027-01"],
      accounts,
      records: [
        { accountId: "main", date: "2026-11-30", amount: 400000 },
        { accountId: "savings", date: "2026-11-30", amount: 1000000 },
        { accountId: "main", date: "2026-12-31", amount: 450000 },
        { accountId: "savings", date: "2026-12-31", amount: 1100000 },
        { accountId: "main", date: "2027-01-31", amount: 300000 },
        { accountId: "savings", date: "2027-01-31", amount: 1150000 },
      ],
    });
    expect(result).toEqual([
      {
        month: "2026-12",
        balances: [
          { accountId: "main", amount: 450000 },
          { accountId: "savings", amount: 1100000 },
        ],
        total: 1550000,
        change: 150000,
      },
      {
        month: "2027-01",
        balances: [
          { accountId: "main", amount: 300000 },
          { accountId: "savings", amount: 1150000 },
        ],
        total: 1450000,
        change: -100000,
      },
    ]);
  });

  test("月末日以外の記録しかない月は、月末残高を未登録として扱う", () => {
    const [result] = computeMonthEndBalances({
      months: ["2026-12"],
      accounts,
      records: [
        { accountId: "main", date: "2026-12-28", amount: 450000 },
        { accountId: "savings", date: "2026-12-31", amount: 1100000 },
      ],
    });
    expect(result!.balances[0]).toEqual({ accountId: "main", amount: null });
    expect(result!.total).toBeNull();
    expect(result!.change).toBeNull();
  });

  test("前月末の合計が確定していなければ増減は出さない", () => {
    const [result] = computeMonthEndBalances({
      months: ["2026-12"],
      accounts,
      records: [
        { accountId: "main", date: "2026-11-30", amount: 1 },
        { accountId: "main", date: "2026-12-31", amount: 2 },
        { accountId: "savings", date: "2026-12-31", amount: 3 },
      ],
    });
    expect(result!.total).toBe(5);
    expect(result!.change).toBeNull();
  });

  test("うるう年の2月末（29日）を月末として扱う", () => {
    const [result] = computeMonthEndBalances({
      months: ["2028-02"],
      accounts,
      records: [
        { accountId: "main", date: "2028-02-28", amount: 1 },
        { accountId: "main", date: "2028-02-29", amount: 10 },
        { accountId: "savings", date: "2028-02-29", amount: 20 },
      ],
    });
    expect(result!.total).toBe(30);
  });
});

describe("computeLatestBalances", () => {
  test("口座ごとの最新の記録を合算し、記録日の違いを示す", () => {
    const result = computeLatestBalances({
      accounts,
      today: "2026-12-03",
      records: [
        { accountId: "main", date: "2026-11-30", amount: 400000 },
        { accountId: "main", date: "2026-12-02", amount: 380000 },
        { accountId: "savings", date: "2026-11-30", amount: 1000000 },
      ],
    });
    expect(result.total).toBe(1380000);
    expect(result.datesDiffer).toBe(true);
    expect(result.records[0]!.record).toEqual({
      accountId: "main",
      date: "2026-12-02",
      amount: 380000,
    });
  });

  test("記録日が同じなら datesDiffer は false", () => {
    const result = computeLatestBalances({
      accounts,
      today: "2026-12-03",
      records: [
        { accountId: "main", date: "2026-11-30", amount: 1 },
        { accountId: "savings", date: "2026-11-30", amount: 2 },
      ],
    });
    expect(result.datesDiffer).toBe(false);
    expect(result.total).toBe(3);
  });

  test("記録の無い口座があれば合計は出さない（0円とみなさない）", () => {
    const result = computeLatestBalances({
      accounts,
      today: "2026-12-03",
      records: [{ accountId: "main", date: "2026-11-30", amount: 400000 }],
    });
    expect(result.total).toBeNull();
    expect(result.missingAccountIds).toEqual(["savings"]);
  });

  test("0円の残高は記録ありとして合算する", () => {
    const result = computeLatestBalances({
      accounts,
      today: "2026-12-03",
      records: [
        { accountId: "main", date: "2026-11-30", amount: 0 },
        { accountId: "savings", date: "2026-11-30", amount: 5 },
      ],
    });
    expect(result.total).toBe(5);
  });
});
