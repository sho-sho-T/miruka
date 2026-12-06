import {
  addMonths,
  datesOfMonth,
  formatYearMonthJa,
  summarizePeriod,
} from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { AssetHero, AssetTotalChart } from "~/public/components/features/assets";
import { CategoryDonut } from "~/public/components/features/category-expenses";
import { DailyChart } from "~/public/components/features/daily-expenses";
import {
  HomeMemo,
  MonthGlance,
  RecentActivity,
  TalkPrompts,
  TodayEntry,
  Welcome,
} from "~/public/components/features/home";
import { ReviewTeaser } from "~/public/components/features/monthly-review";
import { IncomeExpenseChart } from "~/public/components/features/trend-charts";
import { TrendsLink } from "~/public/components/features/trends";
import { Card, PageHeader } from "~/public/components/ui/household";
import { formatDateShort } from "~/public/lib/format";
import { greeting, spendingPace } from "~/public/lib/insights";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import {
  assetOverviewQuery,
  monthDetailQuery,
  monthlyReviewsQuery,
  monthlyTrendQuery,
} from "~/public/lib/queries";
import { css } from "~/styled-system/css";

/** ホームの推移は直近12か月で固定する（期間を変えて見るのは推移ページ） */
const HOME_TREND_MONTHS = 12;

export const Route = createFileRoute("/_app/")({
  validateSearch: validateMonthSearch,
  loaderDeps: ({ search }) => ({ month: resolveMonth(search) }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
      // 支出のペースを前月の同じ日までと比べるために、前月の明細も読む
      context.queryClient.ensureQueryData(monthDetailQuery(addMonths(deps.month, -1))),
      context.queryClient.ensureQueryData(monthlyTrendQuery(deps.month, HOME_TREND_MONTHS)),
      context.queryClient.ensureQueryData(assetOverviewQuery(deps.month, HOME_TREND_MONTHS)),
      context.queryClient.ensureQueryData(monthlyReviewsQuery()),
    ]),
  head: () => ({ meta: [{ title: "ホーム | miruka" }] }),
  component: HomePage,
});

const moreLink = css({
  fontSize: "xs",
  fontWeight: "bold",
  display: "inline-flex",
  alignItems: "center",
  minH: "36px",
  whiteSpace: "nowrap",
});

/** スマホでは1列に並べ直すため、列の入れ物を消して order で順番を決める */
const column = css({
  display: { base: "contents", lg: "flex" },
  flexDirection: "column",
  gap: "4",
  minW: "0",
});

function HomePage() {
  const search = Route.useSearch();
  const { viewer } = Route.useRouteContext();
  const month = resolveMonth(search);
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const { data: previousDetail } = useSuspenseQuery(monthDetailQuery(addMonths(month, -1)));
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, HOME_TREND_MONTHS));
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, HOME_TREND_MONTHS));
  const { data: reviews } = useSuspenseQuery(monthlyReviewsQuery());
  const isCurrentMonth = month === detail.today.slice(0, 7);
  const monthEnd = assets.monthEnds.at(-1);
  const dailyByDate = new Map(detail.dailyExpenses.map((d) => [d.date, d.amount]));
  const dailyValues = datesOfMonth(month).map((date) => ({
    date,
    value: dailyByDate.get(date) ?? null,
  }));
  // 「いつもの月」は、見ている月を除いた終わった月の中央値
  const { typicalExpense } = summarizePeriod({
    months: trend.months.filter((m) => m.month !== month),
    monthEnds: [],
    today: detail.today,
  });
  const pace = spendingPace(detail.dailyExpenses, previousDetail.dailyExpenses);
  const hasTrend = trend.months.some((m) => m.income !== null || m.expense !== null);
  const hasAssetTrend = assets.monthEnds.some((m) => m.total !== null);
  const hasCategory = detail.breakdown.some((b) => b.amount !== null);
  const isBrandNew = !hasTrend && assets.history.length === 0;

  const trendsLink = <TrendsLink section="income">推移を見る</TrendsLink>;

  return (
    <>
      <PageHeader
        title="ホーム"
        month={month}
        description={
          isCurrentMonth
            ? `${greeting()}、${viewer.name}さん。${formatDateShort(detail.today)}です`
            : `${formatYearMonthJa(month)}をふりかえっています`
        }
      />
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 3fr) minmax(320px, 2fr)" },
          gap: "4",
          alignItems: "start",
        })}
      >
        <div className={column}>
          {isBrandNew && (
            <div className={css({ order: { base: 0, lg: "initial" } })}>
              <Welcome name={viewer.name} />
            </div>
          )}
          <div className={css({ order: { base: 1, lg: "initial" } })}>
            <AssetHero assets={assets} linkToAssets />
          </div>
          <div
            className={css({
              order: { base: 3, lg: "initial" },
              display: "flex",
              flexDirection: "column",
              gap: "4",
            })}
          >
            <MonthGlance
              detail={detail}
              monthEnd={monthEnd}
              pace={pace}
              isCurrentMonth={isCurrentMonth}
              typicalExpense={typicalExpense}
            />
            <ReviewTeaser month={month} reviews={reviews} isFinal={detail.summary.isFinal} />
          </div>
          {hasCategory && (
            <Card
              title="何に使った？"
              className={css({ order: { base: 6, lg: "initial" } })}
              action={
                <Link to="/expenses" search={{ month, tab: "category" }} className={moreLink}>
                  くわしく <ChevronRight size={14} aria-hidden="true" />
                </Link>
              }
            >
              <CategoryDonut month={month} breakdown={detail.breakdown} size={180} dense bare />
            </Card>
          )}
          {detail.dailyExpenses.length > 0 && (
            <Card className={css({ order: { base: 7, lg: "initial" } })}>
              <DailyChart month={month} today={detail.today} values={dailyValues} height={180} />
            </Card>
          )}
          {hasTrend && (
            <Card className={css({ order: { base: 8, lg: "initial" } })}>
              <IncomeExpenseChart months={trend.months} action={trendsLink} />
            </Card>
          )}
          {hasAssetTrend && (
            <Card className={css({ order: { base: 9, lg: "initial" } })}>
              <AssetTotalChart
                assets={assets}
                action={<TrendsLink section="assets">推移を見る</TrendsLink>}
              />
            </Card>
          )}
        </div>

        <div className={column}>
          {isCurrentMonth && (
            <div className={css({ order: { base: 2, lg: "initial" } })}>
              <TodayEntry key={detail.today} detail={detail} />
            </div>
          )}
          <div className={css({ order: { base: 4, lg: "initial" }, _empty: { display: "none" } })}>
            <TalkPrompts detail={detail} assetTrend={assets.trend} />
          </div>
          <div className={css({ order: { base: 5, lg: "initial" } })}>
            <HomeMemo key={month} detail={detail} />
          </div>
          <div className={css({ order: { base: 10, lg: "initial" }, _empty: { display: "none" } })}>
            <RecentActivity detail={detail} assets={assets} />
          </div>
        </div>
      </div>
    </>
  );
}
