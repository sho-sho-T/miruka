import {
  addMonths,
  datesOfMonth,
  formatYearMonthJa,
  lastDayOfMonth,
} from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { AssetHero, AssetTotalChart } from "~/public/components/features/assets";
import { CategoryDonut } from "~/public/components/features/category-expenses";
import { DailyChart } from "~/public/components/features/daily-expenses";
import { IncomeExpenseChart } from "~/public/components/features/trend-charts";
import {
  Amount,
  Card,
  PageHeader,
  RangeToggle,
  Stat,
  StatusBadge,
} from "~/public/components/ui/household";
import { formatMonthDay, formatSignedYen } from "~/public/lib/format";
import { resolveMonth, validateMonthSearch, validateRangeSearch } from "~/public/lib/month";
import { assetOverviewQuery, monthDetailQuery, monthlyTrendQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMonthSearch(search),
    ...validateRangeSearch(search),
  }),
  loaderDeps: ({ search }) => ({ month: resolveMonth(search), range: search.range ?? 12 }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
      context.queryClient.ensureQueryData(monthlyTrendQuery(deps.month, deps.range)),
      context.queryClient.ensureQueryData(assetOverviewQuery(deps.month, deps.range)),
    ]),
  head: () => ({ meta: [{ title: "ホーム | miruka" }] }),
  component: HomePage,
});

const moreLink = css({
  fontSize: "xs",
  fontWeight: "bold",
  display: "inline-flex",
  alignItems: "center",
  minH: "32px",
});

function HomePage() {
  const search = Route.useSearch();
  const month = resolveMonth(search);
  const range = search.range ?? 12;
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, range));
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, range));
  const s = detail.summary;
  const prev = detail.previousSummary;
  const monthEnd = assets.monthEnds.at(-1)!;
  const dailyByDate = new Map(detail.dailyExpenses.map((d) => [d.date, d.amount]));
  const dailyValues = datesOfMonth(month).map((date) => ({
    date,
    value: dailyByDate.get(date) ?? null,
  }));
  const rangeToggle = (
    <RangeToggle
      value={range}
      onChange={(next) =>
        navigate({ search: (p) => ({ ...p, range: next === 12 ? undefined : next }) })
      }
    />
  );
  const balanceDiff = s.balance !== null && prev.balance !== null ? s.balance - prev.balance : null;

  return (
    <>
      <PageHeader title="ホーム" month={month} />
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
          gap: "4",
        })}
      >
        <div className={css({ gridColumn: { lg: "1 / -1" } })}>
          <AssetHero assets={assets} linkToAssets />
        </div>

        <Card
          title={`${formatYearMonthJa(month)}の収支`}
          action={
            <StatusBadge
              status={s.isFinal ? "complete" : s.status}
              label={s.isFinal ? "確定" : undefined}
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
            <Stat
              label="収入"
              hint={`前月 ${prev.income === null ? "未入力" : prev.income.toLocaleString() + "円"}`}
            >
              <Amount value={s.income} />
            </Stat>
            <Stat
              label="支出"
              hint={`前月 ${prev.expense === null ? "未入力" : prev.expense.toLocaleString() + "円"}`}
            >
              <Amount value={s.expense} />
            </Stat>
            <Stat
              label="収支"
              hint={balanceDiff === null ? "前月比 —" : `前月比 ${formatSignedYen(balanceDiff)}`}
            >
              <Amount value={s.balance} signed emptyLabel="—" />
            </Stat>
          </div>
          <div
            className={css({
              mt: "4",
              pt: "3",
              borderTop: "1px solid token(colors.border.subtle)",
              display: "flex",
              flexWrap: "wrap",
              gap: "3",
              fontSize: "sm",
              alignItems: "baseline",
            })}
          >
            <span className={css({ color: "text.tertiary" })}>
              {formatMonthDay(lastDayOfMonth(month))}時点の共通資産合計
            </span>
            <strong>
              <Amount value={monthEnd.total} emptyLabel="未登録" />
            </strong>
            {monthEnd.change !== null && (
              <span className={css({ color: "text.secondary" })}>
                （{formatYearMonthJa(addMonths(month, -1))}末から {formatSignedYen(monthEnd.change)}
                ）
              </span>
            )}
          </div>
          <div className={css({ display: "flex", gap: "3", mt: "2", flexWrap: "wrap" })}>
            <Link to="/expenses" search={{ month, tab: undefined }} className={moreLink}>
              支出を入力 <ChevronRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/income" search={{ month }} className={moreLink}>
              収入を入力 <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </Card>

        <Card
          title="カテゴリ別の支出"
          action={
            <Link to="/expenses" search={{ month, tab: "category" }} className={moreLink}>
              内訳を見る <ChevronRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          <CategoryDonut month={month} breakdown={detail.breakdown} size={180} dense />
        </Card>

        <Card className={css({ gridColumn: { lg: "1 / -1" } })}>
          <DailyChart month={month} today={detail.today} values={dailyValues} height={180} />
        </Card>

        <Card className={css({ gridColumn: { lg: "1 / -1" } })}>
          <IncomeExpenseChart months={trend.months} action={rangeToggle} />
        </Card>

        <Card className={css({ gridColumn: { lg: "1 / -1" } })}>
          <AssetTotalChart assets={assets} />
        </Card>

        <Card
          title={`${formatYearMonthJa(month)}のメモ`}
          className={css({ gridColumn: { lg: "1 / -1" } })}
          action={
            <Link to="/report" search={{ month }} className={moreLink}>
              {detail.memo ? "編集する" : "メモを書く"}{" "}
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          {detail.memo ? (
            <p
              className={css({
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                lineHeight: "1.7",
                lineClamp: "6",
              })}
              data-testid="home-memo"
            >
              {detail.memo.body}
            </p>
          ) : (
            <p className={css({ color: "text.tertiary", fontSize: "sm" })}>
              この月のメモはまだありません。
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
