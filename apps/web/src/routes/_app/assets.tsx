import {
  addMonths,
  currentYearMonth,
  lastDayOfMonth,
  type AssetOverviewDto,
} from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import {
  AccountBalanceChart,
  AssetHero,
  AssetTotalChart,
  BalanceForm,
  BalanceHistory,
  MonthEndTable,
} from "~/public/components/features/assets";
import { Card, PageHeader, RangeToggle } from "~/public/components/ui/household";
import { resolveMonth, validateMonthSearch, validateRangeSearch } from "~/public/lib/month";
import { assetOverviewQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/assets")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMonthSearch(search),
    ...validateRangeSearch(search),
  }),
  loaderDeps: ({ search }) => ({ month: resolveMonth(search), range: search.range ?? 12 }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(assetOverviewQuery(deps.month, deps.range)),
  head: () => ({ meta: [{ title: "資産 | miruka" }] }),
  component: AssetsPage,
});

function AssetsPage() {
  const search = Route.useSearch();
  const month = resolveMonth(search);
  const range = search.range ?? 12;
  const navigate = useNavigate({ from: Route.fullPath });
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, range));
  // 今月なら今日、過去の月ならその月の末日を記録日の初期値にする
  const defaultDate = month === currentYearMonth() ? assets.today : lastDayOfMonth(month);

  return (
    <>
      <PageHeader title="資産" month={month} description="ふたりの共通口座の残高と、その増え方" />
      <AssetsContent
        key={month}
        assets={assets}
        month={month}
        defaultDate={defaultDate}
        rangeToggle={
          <RangeToggle
            value={range}
            onChange={(next) =>
              navigate({ search: (prev) => ({ ...prev, range: next === 12 ? undefined : next }) })
            }
          />
        }
      />
    </>
  );
}

/** スマホでは1列に並べ直すため、列の入れ物を消して order で順番を決める */
const column = css({
  display: { base: "contents", lg: "flex" },
  flexDirection: "column",
  gap: "4",
  minW: "0",
});

function AssetsContent({
  assets,
  month,
  defaultDate,
  rangeToggle,
}: {
  assets: AssetOverviewDto;
  month: string;
  defaultDate: string;
  rangeToggle: ReactNode;
}) {
  const [date, setDate] = useState(defaultDate);
  const [main, savings] = assets.accounts;
  const hasMonthEnds = assets.monthEnds.some((m) => m.balances.some((b) => b.amount !== null));
  // 今月を見ているときは「きょう」と「先月末」、過去の月はその月の末日をワンタップで選べるようにする
  const shortcutDates =
    month === currentYearMonth()
      ? [assets.today, lastDayOfMonth(addMonths(month, -1))]
      : [lastDayOfMonth(month)];

  return (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 3fr) minmax(320px, 2fr)" },
        gap: "4",
        alignItems: "start",
      })}
    >
      <div className={column}>
        <div className={css({ order: { base: 1, lg: "initial" } })}>
          <AssetHero assets={assets} />
        </div>
        {hasMonthEnds && (
          <Card className={css({ order: { base: 3, lg: "initial" } })}>
            <AssetTotalChart assets={assets} action={rangeToggle} />
          </Card>
        )}
        {hasMonthEnds && (
          <div
            className={css({
              order: { base: 4, lg: "initial" },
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
                <AccountBalanceChart assets={assets} account={savings} color="var(--series-3)" />
              </Card>
            )}
          </div>
        )}
        <div className={css({ order: { base: 5, lg: "initial" } })}>
          <MonthEndTable assets={assets} />
        </div>
      </div>
      <div className={column}>
        {/* スマホでは合計のすぐ下に置く（開いてすぐ記録できるように） */}
        <div
          id="record"
          className={css({ order: { base: 2, lg: "initial" }, scrollMarginTop: "72px" })}
        >
          <BalanceForm
            key={date}
            assets={assets}
            shortcutDates={shortcutDates}
            date={date}
            onDateChange={setDate}
          />
        </div>
        <div className={css({ order: { base: 6, lg: "initial" } })}>
          <BalanceHistory
            assets={assets}
            onEdit={(next) => {
              setDate(next);
              document.getElementById("record")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
        </div>
      </div>
    </div>
  );
}
