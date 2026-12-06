import {
  addMonths,
  currentYearMonth,
  lastDayOfMonth,
  type AssetOverviewDto,
} from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AssetHero, BalanceForm, BalanceHistory } from "~/public/components/features/assets";
import { PremisesNote } from "~/public/components/features/premises";
import { TrendsLink } from "~/public/components/features/trends";
import { PageHeader } from "~/public/components/ui/household";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import { assetOverviewQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

/** 月末残高の推移は推移ページで見るので、ここでは最小限（1か月分）だけ読む */
const ASSET_MONTHS = 1;

export const Route = createFileRoute("/_app/assets")({
  validateSearch: validateMonthSearch,
  loaderDeps: ({ search }) => ({ month: resolveMonth(search) }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(assetOverviewQuery(deps.month, ASSET_MONTHS)),
  head: () => ({ meta: [{ title: "資産 | miruka" }] }),
  component: AssetsPage,
});

function AssetsPage() {
  const month = resolveMonth(Route.useSearch());
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, ASSET_MONTHS));
  // 今月なら今日、過去の月ならその月の末日を記録日の初期値にする
  const defaultDate = month === currentYearMonth() ? assets.today : lastDayOfMonth(month);

  return (
    <>
      <PageHeader title="資産" month={month} description="ふたりの共通口座の残高と、その増え方" />
      <AssetsContent key={month} assets={assets} month={month} defaultDate={defaultDate} />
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
}: {
  assets: AssetOverviewDto;
  month: string;
  defaultDate: string;
}) {
  const [date, setDate] = useState(defaultDate);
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
        <div className={css({ order: { base: 3, lg: "initial" } })}>
          <TrendsLink section="assets">資産の推移と月末残高を見る</TrendsLink>
          <PremisesNote className={css({ mt: "2" })} />
        </div>
        <div className={css({ order: { base: 4, lg: "initial" } })}>
          <BalanceHistory
            assets={assets}
            onEdit={(next) => {
              setDate(next);
              document.getElementById("record")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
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
      </div>
    </div>
  );
}
