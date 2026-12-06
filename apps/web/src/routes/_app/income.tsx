import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { IncomeEditor } from "~/public/components/features/income-editor";
import { TrendsLink } from "~/public/components/features/trends";
import { Amount, Card, PageHeader, Stat, StatusBadge } from "~/public/components/ui/household";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import { monthDetailQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/income")({
  validateSearch: validateMonthSearch,
  loaderDeps: ({ search }) => ({ month: resolveMonth(search) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
  head: () => ({ meta: [{ title: "収入 | miruka" }] }),
  component: IncomePage,
});

function IncomePage() {
  const month = resolveMonth(Route.useSearch());
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const summary = detail.summary;

  return (
    <>
      <PageHeader
        title="収入"
        month={month}
        description="共通口座に入ってきたお金。月に1回、合計を入れるだけです"
      />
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
              <Amount value={summary.income} emptyLabel="これから" />
            </Stat>
            <Stat label="支出">
              <Amount value={summary.expense} emptyLabel="これから" />
            </Stat>
            <Stat label="収支">
              <Amount value={summary.balance} signed emptyLabel="—" />
            </Stat>
          </div>
          <p
            className={css({ fontSize: "xs", color: "text.tertiary", mt: "3", lineHeight: "1.7" })}
          >
            収入から支出を引いた金額です。引き落とし日のずれなどで、口座残高の増減とは少し違うことがあります。
          </p>
          <TrendsLink section="income" className={css({ mt: "2" })}>
            収入と支出の推移を見る
          </TrendsLink>
        </Card>
      </div>
    </>
  );
}
