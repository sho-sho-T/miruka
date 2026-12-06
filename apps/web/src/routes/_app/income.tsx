import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { IncomeEditor } from "~/public/components/features/income-editor";
import { PremisesNote } from "~/public/components/features/premises";
import { TrendsLink } from "~/public/components/features/trends";
import { Amount, Card, PageHeader, Stat, StatusBadge } from "~/public/components/ui/household";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import { monthDetailQuery } from "~/public/lib/queries";
import { css } from "~/styled-system/css";

export const Route = createFileRoute("/_app/income")({
  validateSearch: validateMonthSearch,
  loaderDeps: ({ search }) => ({ month: resolveMonth(search) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
  head: () => ({ meta: [{ title: "入金 | miruka" }] }),
  component: IncomePage,
});

function IncomePage() {
  const month = resolveMonth(Route.useSearch());
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const summary = detail.summary;

  return (
    <>
      <PageHeader
        title="入金"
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
          title="この月の入金と支出"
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
            <Stat label="入金">
              <Amount value={summary.income} emptyLabel="これから" />
            </Stat>
            <Stat label="支出">
              <Amount value={summary.expense} emptyLabel="これから" />
            </Stat>
            <Stat label="入金と支出の差（参考）">
              <Amount value={summary.balance} signed emptyLabel="—" />
            </Stat>
          </div>
          <p
            className={css({ fontSize: "xs", color: "text.tertiary", mt: "3", lineHeight: "1.7" })}
          >
            入金は共通口座に入ったお金だけ、支出は個人の現金で払った分も含む共通の生活費です。範囲が違うので、差がマイナスでも赤字とは限らず、プラスでもその額が貯まったとは限りません。貯蓄の状況は、資産ページの半年〜1年の動きで確かめられます。
          </p>
          <TrendsLink section="income" className={css({ mt: "2" })}>
            入金と支出の推移を見る
          </TrendsLink>
          <PremisesNote className={css({ mt: "3" })} />
        </Card>
      </div>
    </>
  );
}
