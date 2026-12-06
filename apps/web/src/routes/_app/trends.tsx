import { currentYearMonth, monthsBetween, summarizePeriod } from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import {
  AccountBalanceChart,
  AssetTotalChart,
  MonthEndTable,
} from "~/public/components/features/assets";
import { CategoryTrendCard } from "~/public/components/features/category-trend";
import { BalanceChart, IncomeExpenseChart } from "~/public/components/features/trend-charts";
import {
  PeriodPicker,
  PeriodSummaryCard,
  RecordExportCard,
} from "~/public/components/features/trends";
import { Card, PageHeader } from "~/public/components/ui/household";
import {
  DEFAULT_PERIOD,
  resolvePeriod,
  validatePeriodSearch,
  type PeriodSearch,
} from "~/public/lib/period";
import {
  assetOverviewQuery,
  firstRecordedMonthQuery,
  monthlyTrendQuery,
} from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/trends")({
  validateSearch: (search: Record<string, unknown>): PeriodSearch =>
    validatePeriodSearch(search, currentYearMonth()),
  loaderDeps: ({ search }) => ({ range: search.range, from: search.from, to: search.to }),
  loader: async ({ context, deps }) => {
    const first = await context.queryClient.ensureQueryData(firstRecordedMonthQuery());
    const period = resolvePeriod(deps, {
      current: currentYearMonth(),
      firstRecordedMonth: first.month,
    });
    const count = monthsBetween(period.from, period.to);
    await Promise.all([
      context.queryClient.ensureQueryData(monthlyTrendQuery(period.to, count)),
      context.queryClient.ensureQueryData(assetOverviewQuery(period.to, count)),
    ]);
  },
  head: () => ({ meta: [{ title: "推移 | miruka" }] }),
  component: TrendsPage,
});

/** ほかの画面からのリンク先。固定ヘッダーに隠れないように余白をとる */
const anchor = css({ scrollMarginTop: { base: "72px", lg: "16px" } });

function TrendsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const current = currentYearMonth();
  const { data: first } = useSuspenseQuery(firstRecordedMonthQuery());
  const period = resolvePeriod(search, { current, firstRecordedMonth: first.month });
  const count = monthsBetween(period.from, period.to);
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(period.to, count));
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(period.to, count));
  const summary = summarizePeriod({
    months: trend.months,
    monthEnds: assets.monthEnds,
    today: assets.today,
  });
  const hasMonthEnds = assets.monthEnds.some((m) => m.balances.some((b) => b.amount !== null));
  const [main, savings] = assets.accounts;

  return (
    <>
      <PageHeader
        title="推移"
        description="何か月かをまとめて、お金の流れをながめるページです。期間を選ぶと、グラフと書き出しの両方に反映されます"
      />
      <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
        <PeriodPicker
          preset={search.range ?? DEFAULT_PERIOD}
          period={period}
          current={current}
          onPresetChange={(range) =>
            navigate({
              search:
                range === "custom"
                  ? { range, from: period.from, to: period.to }
                  : { range: range === DEFAULT_PERIOD ? undefined : range },
              replace: true,
              resetScroll: false,
            })
          }
          onCustomChange={(next) =>
            navigate({
              search: { range: "custom", from: next.from, to: next.to },
              replace: true,
              resetScroll: false,
            })
          }
        />
        <PeriodSummaryCard summary={summary} />
        <div
          id="income"
          className={css({
            display: "grid",
            gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 1fr) minmax(0, 1fr)" },
            gap: "4",
          })}
        >
          <Card className={anchor}>
            <IncomeExpenseChart months={trend.months} />
          </Card>
          <Card>
            <BalanceChart months={trend.months} />
          </Card>
        </div>
        <div id="category" className={anchor}>
          <CategoryTrendCard trend={trend} />
        </div>
        <div id="assets" className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
          {hasMonthEnds ? (
            <>
              <Card className={anchor}>
                <AssetTotalChart assets={assets} />
              </Card>
              <div
                className={css({
                  display: "grid",
                  gridTemplateColumns: { base: "minmax(0, 1fr)", md: "1fr 1fr" },
                  gap: "4",
                })}
              >
                {main && (
                  <Card>
                    <AccountBalanceChart assets={assets} account={main} color="var(--series-1)" />
                  </Card>
                )}
                {savings && (
                  <Card>
                    <AccountBalanceChart
                      assets={assets}
                      account={savings}
                      color="var(--series-3)"
                    />
                  </Card>
                )}
              </div>
            </>
          ) : null}
          <div className={hasMonthEnds ? undefined : anchor}>
            <MonthEndTable assets={assets} />
          </div>
        </div>
        <div id="export" className={anchor}>
          <RecordExportCard period={period} />
        </div>
      </div>
    </>
  );
}
