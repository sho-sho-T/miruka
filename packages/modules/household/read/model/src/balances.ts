import {
  addMonths,
  lastDayOfMonth,
  type AccountDto,
  type BalancePointDto,
  type LatestBalancesDto,
  type MonthEndBalanceDto,
} from "@contracts/household-public";

/**
 * 各月の月末残高。記録日がその月の末日である記録だけを月末残高とし、
 * 月の途中の記録を月末残高として扱わない。
 * 合計は全口座がそろったときだけ、増減は前月末の合計も確定しているときだけ算出する。
 */
export function computeMonthEndBalances(input: {
  readonly months: readonly string[];
  readonly accounts: readonly Pick<AccountDto, "id">[];
  readonly records: readonly BalancePointDto[];
}): MonthEndBalanceDto[] {
  const byKey = new Map(input.records.map((r) => [`${r.accountId}|${r.date}`, r.amount]));

  const monthEnd = (month: string) => {
    const date = lastDayOfMonth(month);
    const balances = input.accounts.map((account) => ({
      accountId: account.id,
      amount: byKey.get(`${account.id}|${date}`) ?? null,
    }));
    const complete = balances.length > 0 && balances.every((b) => b.amount !== null);
    const total = complete ? balances.reduce((t, b) => t + (b.amount ?? 0), 0) : null;
    return { month, balances, total };
  };

  return input.months.map((month) => {
    const current = monthEnd(month);
    const previous = monthEnd(addMonths(month, -1));
    const change =
      current.total !== null && previous.total !== null ? current.total - previous.total : null;
    return { ...current, change };
  });
}

/**
 * 各口座の最新の記録（今日以前）と、その合計。
 * どれかの口座に記録が無ければ合計は出さない。記録日が異なる場合はそれを示す。
 */
export function computeLatestBalances(input: {
  readonly accounts: readonly Pick<AccountDto, "id">[];
  readonly records: readonly BalancePointDto[];
  readonly today: string;
}): LatestBalancesDto {
  const records = input.accounts.map((account) => {
    const latest = input.records
      .filter((r) => r.accountId === account.id && r.date <= input.today)
      .reduce<BalancePointDto | null>(
        (best, r) => (best === null || r.date > best.date ? r : best),
        null,
      );
    return { accountId: account.id, record: latest };
  });
  const missingAccountIds = records.filter((r) => r.record === null).map((r) => r.accountId);
  const dates = new Set(records.flatMap((r) => (r.record ? [r.record.date] : [])));
  const total =
    records.length > 0 && missingAccountIds.length === 0
      ? records.reduce((t, r) => t + (r.record?.amount ?? 0), 0)
      : null;
  return { records, total, missingAccountIds, datesDiffer: dates.size > 1 };
}
