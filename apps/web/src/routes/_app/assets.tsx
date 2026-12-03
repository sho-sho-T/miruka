import {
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
      <PageHeader title="資産" month={month} description="共通口座（メイン・貯蓄用）の残高" />
      <AssetsContent
        key={month}
        assets={assets}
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

function AssetsContent({
  assets,
  defaultDate,
  rangeToggle,
}: {
  assets: AssetOverviewDto;
  defaultDate: string;
  rangeToggle: ReactNode;
}) {
  const [date, setDate] = useState(defaultDate);
  const [main, savings] = assets.accounts;

  return (
    <>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 3fr) minmax(320px, 2fr)" },
          gap: "4",
          alignItems: "start",
        })}
      >
        <div className={css({ display: "flex", flexDirection: "column", gap: "4", minW: "0" })}>
          <AssetHero assets={assets} />
          <Card>
            <AssetTotalChart assets={assets} action={rangeToggle} />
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
                <AccountBalanceChart assets={assets} account={savings} color="var(--series-3)" />
              </Card>
            )}
          </div>
          <MonthEndTable assets={assets} />
        </div>
        <div className={css({ display: "flex", flexDirection: "column", gap: "4", minW: "0" })}>
          <BalanceForm
            key={date}
            assets={assets}
            defaultDate={defaultDate}
            date={date}
            onDateChange={setDate}
          />
          <BalanceHistory
            assets={assets}
            onEdit={(next) => {
              setDate(next);
              document
                .getElementById("balance-date")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        </div>
      </div>
    </>
  );
}
