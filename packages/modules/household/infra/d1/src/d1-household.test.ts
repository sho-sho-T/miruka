import { HouseholdCommandType, HouseholdQueryType } from "@contracts/household-public";
import { createProtectedContext } from "@contracts/shared-kernel/server";
import { HouseholdQueryBusImpl } from "@modules/household-read-application";
import { HouseholdCommandBusImpl } from "@modules/household-write-application";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import { D1HouseholdReadRepository } from "./d1-household-read-repository";
import { D1HouseholdWriteRepository } from "./d1-household-write-repository";
import { clearHouseholdData, createTestDatabase, type TestDatabase } from "./testing/d1";

// 2027-01-10 (JST)
const clock = () => new Date("2027-01-10T03:00:00Z");
const taro = createProtectedContext("u-taro");
const hanako = createProtectedContext("u-hanako");

let database: TestDatabase;
let commands: HouseholdCommandBusImpl;
let queries: HouseholdQueryBusImpl;

beforeAll(async () => {
  database = await createTestDatabase();
  commands = new HouseholdCommandBusImpl(new D1HouseholdWriteRepository(database.db), clock);
  queries = new HouseholdQueryBusImpl(new D1HouseholdReadRepository(database.db), clock);
});

afterAll(async () => {
  await database.dispose();
});

beforeEach(async () => {
  await clearHouseholdData(database.d1);
});

async function run(sql: string) {
  return database.d1.prepare(sql).run();
}

const audit = `1, '2026-12-01', 'u-taro', '2026-12-01', 'u-taro'`;

describe("DB の一意制約・検査制約", () => {
  test("日別支出の日付は重複できない", async () => {
    await run(`INSERT INTO daily_expenses VALUES ('2026-12-01', 100, ${audit})`);
    await expect(
      run(`INSERT INTO daily_expenses VALUES ('2026-12-01', 200, ${audit})`),
    ).rejects.toThrow(/UNIQUE|PRIMARY/i);
  });

  test("月別カテゴリ支出の年月・カテゴリは重複できない", async () => {
    await run(`INSERT INTO monthly_category_expenses VALUES ('2026-12', 'food', 100, ${audit})`);
    await expect(
      run(`INSERT INTO monthly_category_expenses VALUES ('2026-12', 'food', 200, ${audit})`),
    ).rejects.toThrow(/UNIQUE|PRIMARY/i);
    // 別の月・別のカテゴリなら登録できる
    await run(`INSERT INTO monthly_category_expenses VALUES ('2026-11', 'food', 100, ${audit})`);
    await run(`INSERT INTO monthly_category_expenses VALUES ('2026-12', 'housing', 100, ${audit})`);
  });

  test("月別収入の年月は重複できない", async () => {
    await run(`INSERT INTO monthly_incomes VALUES ('2026-12', 100, ${audit})`);
    await expect(
      run(`INSERT INTO monthly_incomes VALUES ('2026-12', 1, ${audit})`),
    ).rejects.toThrow(/UNIQUE|PRIMARY/i);
  });

  test("口座残高の口座・記録日は重複できない", async () => {
    await run(`INSERT INTO account_balances VALUES ('main', '2026-12-31', 100, ${audit})`);
    await expect(
      run(`INSERT INTO account_balances VALUES ('main', '2026-12-31', 1, ${audit})`),
    ).rejects.toThrow(/UNIQUE|PRIMARY/i);
    await run(`INSERT INTO account_balances VALUES ('savings', '2026-12-31', 1, ${audit})`);
  });

  test("月次メモの年月は重複できない", async () => {
    await run(`INSERT INTO monthly_memos VALUES ('2026-12', 'a', ${audit})`);
    await expect(
      run(`INSERT INTO monthly_memos VALUES ('2026-12', 'b', ${audit})`),
    ).rejects.toThrow(/UNIQUE|PRIMARY/i);
  });

  test("金額は負にできない", async () => {
    await expect(
      run(`INSERT INTO daily_expenses VALUES ('2026-12-02', -1, ${audit})`),
    ).rejects.toThrow(/CHECK/i);
  });

  test("口座はメイン・貯蓄用の2種類だけ", async () => {
    await expect(
      run(`INSERT INTO bank_accounts VALUES ('invest', 'investment', '投資', 3, ${audit})`),
    ).rejects.toThrow(/CHECK/i);
    await expect(
      run(`INSERT INTO bank_accounts VALUES ('main2', 'main', 'もう一つのメイン', 3, ${audit})`),
    ).rejects.toThrow(/UNIQUE/i);
  });

  test("初期データとして2口座・15カテゴリが登録されている", async () => {
    const accounts = await database.d1.prepare("SELECT id, name FROM bank_accounts").all();
    expect(accounts.results).toEqual([
      { id: "main", name: "代表口座" },
      { id: "savings", name: "貯蓄用口座" },
    ]);
    const categories = await database.d1
      .prepare("SELECT count(*) AS n FROM expense_categories")
      .first<{ n: number }>();
    expect(categories?.n).toBe(15);
  });
});

describe("書き込みと集計", () => {
  test("一括保存は1トランザクション（途中で失敗すれば何も保存されない）", async () => {
    await run(`INSERT INTO daily_expenses VALUES ('2026-12-02', 100, ${audit})`);
    const repo = new D1HouseholdWriteRepository(database.db);
    await expect(
      repo.applyDailyExpenses(
        [
          { kind: "insert", key: "2026-12-01", value: 1, version: 1 },
          { kind: "insert", key: "2026-12-02", value: 2, version: 1 },
        ],
        { userId: "u-taro", at: "2027-01-10T00:00:00Z" },
      ),
    ).rejects.toThrow();
    const rows = await database.d1.prepare("SELECT date FROM daily_expenses").all();
    expect(rows.results).toEqual([{ date: "2026-12-02" }]);
  });

  test("日別・カテゴリ別・収入から月次サマリを算出し、二重計上しない", async () => {
    const save = await commands.execute(
      {
        commandType: HouseholdCommandType.SaveDailyExpenses,
        month: "2026-12",
        entries: [
          { date: "2026-12-01", amount: 200000, expectedVersion: null },
          { date: "2026-12-02", amount: 0, expectedVersion: null },
          { date: "2026-12-31", amount: 50000, expectedVersion: null },
        ],
      },
      taro,
    );
    expect(save.isOk()).toBe(true);
    await commands.execute(
      {
        commandType: HouseholdCommandType.SaveCategoryExpenses,
        month: "2026-12",
        entries: [
          { categoryId: "housing", amount: 80000, expectedVersion: null },
          { categoryId: "food", amount: 60000, expectedVersion: null },
          { categoryId: "daily-goods", amount: 20000, expectedVersion: null },
          { categoryId: "other", amount: 90000, expectedVersion: null },
        ],
      },
      hanako,
    );
    await commands.execute(
      {
        commandType: HouseholdCommandType.SaveMonthlyIncome,
        month: "2026-12",
        amount: 300000,
        expectedVersion: null,
      },
      hanako,
    );

    const detail = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetMonthDetail, month: "2026-12" },
        taro,
      )
    )._unsafeUnwrap();

    expect(detail.summary).toMatchObject({
      income: 300000,
      expense: 250000,
      balance: 50000,
      categoryTotal: 250000,
      difference: 0,
      dailyEnteredDays: 3,
      daysInMonth: 31,
      status: "partial",
    });
    expect(detail.dailyExpenses.map((d) => [d.date, d.amount])).toEqual([
      ["2026-12-01", 200000],
      ["2026-12-02", 0],
      ["2026-12-31", 50000],
    ]);
    expect(detail.income).toMatchObject({ amount: 300000, updatedByName: "はなこ" });
    expect(detail.breakdown.find((b) => b.categoryId === "housing")?.share).toBeCloseTo(0.32);
  });

  test("カテゴリを無効化しても過去の金額は残り、集計に含まれる", async () => {
    await commands.execute(
      {
        commandType: HouseholdCommandType.SaveCategoryExpenses,
        month: "2026-11",
        entries: [{ categoryId: "wedding", amount: 120000, expectedVersion: null }],
      },
      taro,
    );
    const update = await commands.execute(
      {
        commandType: HouseholdCommandType.UpdateCategory,
        categoryId: "wedding",
        isActive: false,
        expectedVersion: 1,
      },
      taro,
    );
    expect(update.isOk()).toBe(true);

    const detail = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetMonthDetail, month: "2026-11" },
        taro,
      )
    )._unsafeUnwrap();
    expect(detail.summary.categoryTotal).toBe(120000);
    expect(detail.breakdown.find((b) => b.categoryId === "wedding")).toMatchObject({
      name: "結婚式関連",
      isActive: false,
      amount: 120000,
    });
    // 金額の無い月では、無効なカテゴリは入力対象にならない
    const january = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetMonthDetail, month: "2027-01" },
        taro,
      )
    )._unsafeUnwrap();
    expect(january.breakdown.some((b) => b.categoryId === "wedding")).toBe(false);
    expect(january.summary.categoryExpectedCount).toBe(14);
  });

  test("年をまたぐ月次推移を算出し、未入力の月は null のまま", async () => {
    for (const [month, date, amount] of [
      ["2026-11", "2026-11-15", 1000],
      ["2027-01", "2027-01-05", 3000],
    ] as const) {
      await commands.execute(
        {
          commandType: HouseholdCommandType.SaveDailyExpenses,
          month,
          entries: [{ date, amount, expectedVersion: null }],
        },
        taro,
      );
    }
    const trend = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetMonthlyTrend, endMonth: "2027-01", months: 3 },
        taro,
      )
    )._unsafeUnwrap();
    expect(trend.months.map((m) => [m.month, m.expense, m.status])).toEqual([
      ["2026-11", 1000, "partial"],
      ["2026-12", null, "empty"],
      ["2027-01", 3000, "partial"],
    ]);
  });

  test("残高の最新値・月末残高・前月末からの増減", async () => {
    await commands.execute(
      {
        commandType: HouseholdCommandType.SaveAccountBalances,
        entries: [
          { accountId: "main", date: "2026-11-30", amount: 400000, expectedVersion: null },
          { accountId: "savings", date: "2026-11-30", amount: 1000000, expectedVersion: null },
          { accountId: "main", date: "2026-12-31", amount: 300000, expectedVersion: null },
          { accountId: "savings", date: "2026-12-31", amount: 1200000, expectedVersion: null },
          { accountId: "main", date: "2027-01-08", amount: 280000, expectedVersion: null },
        ],
      },
      taro,
    );
    const assets = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetAssetOverview, endMonth: "2026-12", months: 3 },
        taro,
      )
    )._unsafeUnwrap();

    expect(assets.latest.total).toBe(1480000);
    expect(assets.latest.datesDiffer).toBe(true);
    expect(assets.previousMonthEnd).toMatchObject({ month: "2026-12", total: 1500000 });
    expect(assets.changeFromPreviousMonthEnd).toBe(-20000);
    expect(assets.monthEnds.map((m) => [m.month, m.total, m.change])).toEqual([
      ["2026-10", null, null],
      ["2026-11", 1400000, null],
      ["2026-12", 1500000, 100000],
    ]);
    expect(assets.history).toHaveLength(5);
    expect(assets.history[0]).toMatchObject({ date: "2027-01-08", updatedByName: "たろう" });
  });

  test("月次メモは改行を保持し、更新者と更新日時を記録する", async () => {
    await commands.execute(
      {
        commandType: HouseholdCommandType.SaveMonthlyMemo,
        month: "2026-12",
        body: "結婚式の前撮り費用を支払った\n\nクリスマスは少し贅沢なディナーに行った",
        expectedVersion: null,
      },
      hanako,
    );
    const detail = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetMonthDetail, month: "2026-12" },
        taro,
      )
    )._unsafeUnwrap();
    expect(detail.memo).toEqual({
      month: "2026-12",
      body: "結婚式の前撮り費用を支払った\n\nクリスマスは少し贅沢なディナーに行った",
      version: 1,
      updatedAt: "2027-01-10T03:00:00.000Z",
      updatedByName: "はなこ",
    });
  });

  test("同時編集: 古い version での保存は拒否され、先に保存した内容が残る", async () => {
    const first = () =>
      commands.execute(
        {
          commandType: HouseholdCommandType.SaveMonthlyIncome,
          month: "2026-12",
          amount: 1,
          expectedVersion: null,
        },
        taro,
      );
    expect((await first()).isOk()).toBe(true);
    const second = await commands.execute(
      {
        commandType: HouseholdCommandType.SaveMonthlyIncome,
        month: "2026-12",
        amount: 2,
        expectedVersion: null,
      },
      hanako,
    );
    expect(second._unsafeUnwrapErr().tag).toBe("HouseholdConflict");
  });
});

describe("記録の書き出し", () => {
  test("いちばん古い記録の月は、支出・収入・残高・メモのうち最も古いもの", async () => {
    const read = new D1HouseholdReadRepository(database.db);
    expect(await read.findFirstRecordedMonth()).toBeNull();

    await run(`INSERT INTO daily_expenses VALUES ('2026-03-05', 100, ${audit})`);
    await run(`INSERT INTO monthly_incomes VALUES ('2026-02', 100, ${audit})`);
    expect(await read.findFirstRecordedMonth()).toBe("2026-02");

    await run(`INSERT INTO account_balances VALUES ('main', '2025-12-31', 100, ${audit})`);
    expect(await read.findFirstRecordedMonth()).toBe("2025-12");

    await run(`INSERT INTO monthly_memos VALUES ('2025-11', 'はじめた', ${audit})`);
    expect(await read.findFirstRecordedMonth()).toBe("2025-11");
  });

  test("期間の記録を、口座の名前と記録した人を含めずに書き出す", async () => {
    await run(`INSERT INTO daily_expenses VALUES ('2026-12-01', 1200, ${audit})`);
    await run(`INSERT INTO daily_expenses VALUES ('2026-12-02', 0, ${audit})`);
    await run(`INSERT INTO monthly_category_expenses VALUES ('2026-12', 'food', 1200, ${audit})`);
    await run(`INSERT INTO monthly_incomes VALUES ('2026-12', 400000, ${audit})`);
    await run(`INSERT INTO monthly_memos VALUES ('2026-12', '年末の買い出し', ${audit})`);
    await run(`INSERT INTO account_balances VALUES ('main', '2026-12-31', 1000, ${audit})`);
    await run(`INSERT INTO account_balances VALUES ('savings', '2026-12-31', 2000, ${audit})`);

    const result = (
      await queries.execute(
        { queryType: HouseholdQueryType.GetRecordExport, fromMonth: "2026-11", toMonth: "2026-12" },
        taro,
      )
    )._unsafeUnwrap();
    const december = result.months[1]!;
    expect(december.summary).toMatchObject({ income: 400000, expense: 1200, balance: 398800 });
    expect(december.days.slice(0, 3)).toEqual([
      { date: "2026-12-01", amount: 1200 },
      { date: "2026-12-02", amount: 0 },
      { date: "2026-12-03", amount: null },
    ]);
    expect(december.memo).toBe("年末の買い出し");
    expect(december.monthEnd.total).toBe(3000);
    expect(result.categories.find((c) => c.name === "食費")?.total).toBe(1200);
    expect(result.months[0]!.summary.expense).toBeNull();
    const json = JSON.stringify(result);
    // 口座名（初期データの名前）は書き出さず、メイン口座 / 貯蓄口座に置き換える
    expect(json).not.toContain("代表口座");
    expect(json).not.toContain("貯蓄用口座");
    expect(json).not.toContain("u-taro");
  });
});
