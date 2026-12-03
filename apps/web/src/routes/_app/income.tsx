import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { IncomeEditor } from "~/public/components/features/income-editor";
import { BalanceChart, IncomeExpenseChart } from "~/public/components/features/trend-charts";
import {
  Amount,
  Card,
  PageHeader,
  RangeToggle,
  Stat,
  StatusBadge,
} from "~/public/components/ui/household";
import { resolveMonth, validateMonthSearch, validateRangeSearch } from "~/public/lib/month";
import { monthDetailQuery, monthlyTrendQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/income")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMonthSearch(search),
    ...validateRangeSearch(search),
  }),
  loaderDeps: ({ search }) => ({ month: resolveMonth(search), range: search.range ?? 12 }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
      context.queryClient.ensureQueryData(monthlyTrendQuery(deps.month, deps.range)),
    ]),
  head: () => ({ meta: [{ title: "収入 | miruka" }] }),
  component: IncomePage,
});

function IncomePage() {
  const search = Route.useSearch();
  const month = resolveMonth(search);
  const range = search.range ?? 12;
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, range));
  const summary = detail.summary;
  const rangeToggle = (
    <RangeToggle
      value={range}
      onChange={(next) =>
        navigate({ search: (prev) => ({ ...prev, range: next === 12 ? undefined : next }) })
      }
    />
  );

  return (
    <>
      <PageHeader title="収入" month={month} description="共通口座に入ったお金（月ごとの合計）" />
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 1fr) minmax(0, 1fr)" },
          gap: "4",
        })}
      >
        <IncomeEditor key={month} detail={detail} />
        <Card
          title="この月の収支"
          action={
            <StatusBadge
              status={summary.isFinal ? "complete" : summary.status}
              label={summary.isFinal ? "確定" : undefined}
            />
          }
        >
          <div
            className={css({
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "3",
            })}
          >
            <Stat label="収入">
              <Amount value={summary.income} />
            </Stat>
            <Stat label="支出">
              <Amount value={summary.expense} />
            </Stat>
            <Stat label="収支">
              <Amount value={summary.balance} signed emptyLabel="—" />
            </Stat>
          </div>
          <p
            className={css({ fontSize: "xs", color: "text.tertiary", mt: "3", lineHeight: "1.7" })}
          >
            収支は共通家計の収支です。引き落とし日の違いなどにより、口座残高の増減とは一致しないことがあります。
          </p>
        </Card>
        <Card className={css({ gridColumn: { lg: "1 / -1" } })}>
          <IncomeExpenseChart months={trend.months} action={rangeToggle} />
        </Card>
        <Card className={css({ gridColumn: { lg: "1 / -1" } })}>
          <BalanceChart months={trend.months} />
        </Card>
      </div>
    </>
  );
}
