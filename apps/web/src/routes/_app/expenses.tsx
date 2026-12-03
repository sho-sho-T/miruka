import type { TrendMonths } from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { CategoryExpenses } from "~/public/components/features/category-expenses";
import { CategoryTrendCard } from "~/public/components/features/category-trend";
import { DailyExpenses } from "~/public/components/features/daily-expenses";
import { ExpenseOverview } from "~/public/components/features/expense-overview";
import { PageHeader, RangeToggle } from "~/public/components/ui/household";
import { Segmented } from "~/public/components/ui/primitives";
import { resolveMonth, validateMonthSearch, validateRangeSearch } from "~/public/lib/month";
import { monthDetailQuery, monthlyTrendQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

type Tab = "daily" | "category";

export const Route = createFileRoute("/_app/expenses")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMonthSearch(search),
    ...validateRangeSearch(search),
    tab: search.tab === "category" ? ("category" as const) : undefined,
  }),
  loaderDeps: ({ search }) => ({
    month: resolveMonth(search),
    range: search.range ?? 12,
    tab: search.tab,
  }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
      // 推移はカテゴリ別タブでだけ使う
      deps.tab === "category"
        ? context.queryClient.ensureQueryData(monthlyTrendQuery(deps.month, deps.range))
        : null,
    ]),
  head: () => ({ meta: [{ title: "支出 | miruka" }] }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const search = Route.useSearch();
  const month = resolveMonth(search);
  const tab: Tab = search.tab ?? "daily";
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));

  return (
    <>
      <PageHeader title="支出" month={month} />
      <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
        <ExpenseOverview summary={detail.summary} />
        <div className={css({ maxW: "420px" })}>
          <Segmented<Tab>
            label="支出の種類"
            value={tab}
            onChange={(next) =>
              navigate({
                search: (prev) => ({ ...prev, tab: next === "daily" ? undefined : next }),
              })
            }
            options={[
              { value: "daily", label: "日別支出" },
              { value: "category", label: "カテゴリ別支出" },
            ]}
          />
        </div>
        {tab === "daily" ? (
          <DailyExpenses key={month} detail={detail} />
        ) : (
          <>
            <CategoryExpenses key={month} detail={detail} />
            <CategoryTrend month={month} range={search.range ?? 12} />
          </>
        )}
      </div>
    </>
  );
}

function CategoryTrend({ month, range }: { month: string; range: TrendMonths }) {
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, range));
  return (
    <CategoryTrendCard
      trend={trend}
      action={
        <RangeToggle
          value={range}
          onChange={(next) =>
            navigate({ search: (prev) => ({ ...prev, range: next === 12 ? undefined : next }) })
          }
        />
      }
    />
  );
}
