import { HouseholdCommandType } from "@contracts/household-public";
import { createProtectedContext, createPublicContext } from "@contracts/shared-kernel/server";
import { beforeEach, describe, expect, test } from "vitest";

import { HouseholdCommandBusImpl } from "./household-command-bus-impl";
import { InMemoryHouseholdWriteRepository } from "./testing/in-memory-repository";

// 2026-12-03 12:00 (JST)
const clock = () => new Date("2026-12-03T03:00:00Z");
const taro = createProtectedContext("user-taro");
const hanako = createProtectedContext("user-hanako");

let repo: InMemoryHouseholdWriteRepository;
let bus: HouseholdCommandBusImpl;

beforeEach(() => {
  repo = new InMemoryHouseholdWriteRepository();
  bus = new HouseholdCommandBusImpl(repo, clock);
});

const saveDaily = (
  entries: { date: string; amount: number | null; expectedVersion: number | null }[],
  month = "2026-12",
) => ({ commandType: HouseholdCommandType.SaveDailyExpenses as const, month, entries });

describe("日別支出", () => {
  test("月単位でまとめて登録でき、0円と未入力が区別される", async () => {
    const result = await bus.execute(
      saveDaily([
        { date: "2026-12-01", amount: 5200, expectedVersion: null },
        { date: "2026-12-02", amount: 0, expectedVersion: null },
        { date: "2026-12-03", amount: null, expectedVersion: null },
      ]),
      taro,
    );

    expect(result.isOk()).toBe(true);
    expect(repo.daily.get("2026-12-01")?.value).toBe(5200);
    expect(repo.daily.get("2026-12-02")?.value).toBe(0);
    expect(repo.daily.has("2026-12-03")).toBe(false);
  });

  test("同じ日付は1件のまま更新される（もう一方の利用者も編集できる）", async () => {
    await bus.execute(
      saveDaily([{ date: "2026-12-01", amount: 100, expectedVersion: null }]),
      taro,
    );
    await bus.execute(saveDaily([{ date: "2026-12-01", amount: 300, expectedVersion: 1 }]), hanako);

    expect(repo.daily.size).toBe(1);
    expect(repo.daily.get("2026-12-01")).toMatchObject({
      value: 300,
      version: 2,
      createdBy: "user-taro",
      updatedBy: "user-hanako",
    });
  });

  test("相手が先に保存していたら上書きしない", async () => {
    await bus.execute(
      saveDaily([{ date: "2026-12-01", amount: 100, expectedVersion: null }]),
      taro,
    );
    // はなこさんは未入力の状態で画面を開いていた
    const result = await bus.execute(
      saveDaily([{ date: "2026-12-01", amount: 999, expectedVersion: null }]),
      hanako,
    );

    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdConflict");
    expect(repo.daily.get("2026-12-01")?.value).toBe(100);
  });

  test("未来の日付は登録できない（明日 = 2026-12-04）", async () => {
    const result = await bus.execute(
      saveDaily([
        { date: "2026-12-03", amount: 100, expectedVersion: null },
        { date: "2026-12-04", amount: 100, expectedVersion: null },
      ]),
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
    expect(repo.daily.size).toBe(0);
  });

  test("対象月以外の日付は受け付けない", async () => {
    const result = await bus.execute(
      saveDaily([{ date: "2026-11-30", amount: 100, expectedVersion: null }]),
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });

  test("未ログインのコンテキストでは保存できない", async () => {
    const result = await bus.execute(
      saveDaily([{ date: "2026-12-01", amount: 100, expectedVersion: null }]),
      createPublicContext(),
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdUnauthorized");
    expect(repo.daily.size).toBe(0);
  });
});

describe("カテゴリ別支出", () => {
  const save = (
    entries: { categoryId: string; amount: number | null; expectedVersion: number | null }[],
    month = "2026-11",
  ) => ({
    commandType: HouseholdCommandType.SaveCategoryExpenses as const,
    month,
    entries,
  });

  test("複数カテゴリをまとめて登録できる", async () => {
    const result = await bus.execute(
      save([
        { categoryId: "food", amount: 60000, expectedVersion: null },
        { categoryId: "housing", amount: 80000, expectedVersion: null },
      ]),
      taro,
    );
    expect(result.isOk()).toBe(true);
    expect(repo.categoryExpenses.get("2026-11|food")?.value).toBe(60000);
    expect(repo.categoryExpenses.get("2026-11|housing")?.value).toBe(80000);
  });

  test("存在しないカテゴリは拒否する", async () => {
    const result = await bus.execute(
      save([{ categoryId: "unknown", amount: 1, expectedVersion: null }]),
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });

  test("来月の実績は登録できない", async () => {
    const result = await bus.execute(
      save([{ categoryId: "food", amount: 1, expectedVersion: null }], "2027-01"),
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });
});

describe("月間収入", () => {
  const save = (amount: number | null, expectedVersion: number | null, month = "2026-12") => ({
    commandType: HouseholdCommandType.SaveMonthlyIncome as const,
    month,
    amount,
    expectedVersion,
  });

  test("登録・更新・削除ができ、1か月1件", async () => {
    await bus.execute(save(300000, null), taro);
    await bus.execute(save(320000, 1), hanako);
    expect(repo.incomes.size).toBe(1);
    expect(repo.incomes.get("2026-12")?.value).toBe(320000);

    await bus.execute(save(null, 2), taro);
    expect(repo.incomes.size).toBe(0);
  });
});

describe("口座残高", () => {
  test("2口座の月末残高をまとめて登録できる", async () => {
    const result = await bus.execute(
      {
        commandType: HouseholdCommandType.SaveAccountBalances,
        entries: [
          { accountId: "main", date: "2026-11-30", amount: 520000, expectedVersion: null },
          { accountId: "savings", date: "2026-11-30", amount: 1500000, expectedVersion: null },
        ],
      },
      taro,
    );
    expect(result.isOk()).toBe(true);
    expect(repo.balances.get("main|2026-11-30")?.value).toBe(520000);
    expect(repo.balances.get("savings|2026-11-30")?.value).toBe(1500000);
  });

  test("未来の日付の残高は登録できない", async () => {
    const result = await bus.execute(
      {
        commandType: HouseholdCommandType.SaveAccountBalances,
        entries: [{ accountId: "main", date: "2026-12-31", amount: 1, expectedVersion: null }],
      },
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });

  test("存在しない口座は登録できない", async () => {
    const result = await bus.execute(
      {
        commandType: HouseholdCommandType.SaveAccountBalances,
        entries: [{ accountId: "personal", date: "2026-12-01", amount: 1, expectedVersion: null }],
      },
      taro,
    );
    expect(result._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });
});

describe("月次メモ", () => {
  const save = (body: string, expectedVersion: number | null) => ({
    commandType: HouseholdCommandType.SaveMonthlyMemo as const,
    month: "2026-12",
    body,
    expectedVersion,
  });

  test("改行を保持して保存し、更新者を記録する", async () => {
    await bus.execute(save("ダイニングテーブルを購入した！\r\n\r\n旅行に行った", null), hanako);
    expect(repo.memos.get("2026-12")).toMatchObject({
      value: "ダイニングテーブルを購入した！\n\n旅行に行った",
      updatedBy: "user-hanako",
    });
  });

  test("空にすると削除される", async () => {
    await bus.execute(save("メモ", null), taro);
    await bus.execute(save("  \n ", 1), taro);
    expect(repo.memos.size).toBe(0);
  });
});

describe("カテゴリ管理", () => {
  test("追加すると末尾に並ぶ。同じ名前は追加できない", async () => {
    expect(
      (
        await bus.execute(
          { commandType: HouseholdCommandType.CreateCategory, name: "ペット" },
          taro,
        )
      ).isOk(),
    ).toBe(true);
    expect(repo.categories.at(-1)).toMatchObject({ name: "ペット", sortOrder: 3, isActive: true });

    const dup = await bus.execute(
      { commandType: HouseholdCommandType.CreateCategory, name: "食費" },
      taro,
    );
    expect(dup._unsafeUnwrapErr().tag).toBe("HouseholdValidation");
  });

  test("無効化・名称変更ができ、古い version では更新できない", async () => {
    const ok = await bus.execute(
      {
        commandType: HouseholdCommandType.UpdateCategory,
        categoryId: "food",
        isActive: false,
        name: "食料品",
        expectedVersion: 1,
      },
      taro,
    );
    expect(ok.isOk()).toBe(true);
    expect(repo.categories.find((c) => c.id === "food")).toMatchObject({
      name: "食料品",
      isActive: false,
      version: 2,
    });

    const stale = await bus.execute(
      {
        commandType: HouseholdCommandType.UpdateCategory,
        categoryId: "food",
        isActive: true,
        expectedVersion: 1,
      },
      hanako,
    );
    expect(stale._unsafeUnwrapErr().tag).toBe("HouseholdConflict");
  });

  test("並べ替えはすべてのカテゴリを指定する必要がある", async () => {
    const ok = await bus.execute(
      { commandType: HouseholdCommandType.ReorderCategories, categoryIds: ["housing", "food"] },
      taro,
    );
    expect(ok.isOk()).toBe(true);
    expect(repo.categories.find((c) => c.id === "housing")?.sortOrder).toBe(1);

    const partial = await bus.execute(
      { commandType: HouseholdCommandType.ReorderCategories, categoryIds: ["food"] },
      taro,
    );
    expect(partial._unsafeUnwrapErr().tag).toBe("HouseholdConflict");
  });
});

test("口座名を変更できる", async () => {
  const result = await bus.execute(
    {
      commandType: HouseholdCommandType.RenameAccount,
      accountId: "main",
      name: " サンプル銀行・代表口座 ",
      expectedVersion: 1,
    },
    taro,
  );
  expect(result.isOk()).toBe(true);
  expect(repo.accounts[0]).toMatchObject({ name: "サンプル銀行・代表口座", version: 2 });
});
