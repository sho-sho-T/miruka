import { formatYearMonthJa } from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { TalkPrompts } from "~/public/components/features/home";
import { MemoEditor } from "~/public/components/features/memo-editor";
import {
  MonthlyReviewCard,
  ReviewHistory,
  ReviewSheet,
} from "~/public/components/features/monthly-review";
import { ReportSheet } from "~/public/components/features/report-sheet";
import { TrendsLink } from "~/public/components/features/trends";
import { Card, Notice, PageHeader } from "~/public/components/ui/household";
import { primaryButton, secondaryButton, Segmented } from "~/public/components/ui/primitives";
import { useElementWidth } from "~/public/hooks/use-element-width";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import {
  assetOverviewQuery,
  monthDetailQuery,
  monthlyReviewQuery,
  monthlyReviewsQuery,
  monthlyTrendQuery,
} from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

const MM = 96 / 25.4;
const SHEET_WIDTH_PX = 210 * MM;
/** A4 縦の本文の高さ（297mm − 余白 10mm × 2） */
const CONTENT_HEIGHT_PX = 277 * MM;

export const Route = createFileRoute("/_app/report")({
  validateSearch: validateMonthSearch,
  loaderDeps: ({ search }) => ({ month: resolveMonth(search) }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(monthDetailQuery(deps.month)),
      context.queryClient.ensureQueryData(monthlyTrendQuery(deps.month, 6)),
      context.queryClient.ensureQueryData(assetOverviewQuery(deps.month, 3)),
      context.queryClient.ensureQueryData(monthlyReviewQuery(deps.month)),
      context.queryClient.ensureQueryData(monthlyReviewsQuery()),
    ]),
  head: () => ({ meta: [{ title: "ふりかえり | miruka" }] }),
  component: ReportPage,
});

/** 印刷する内容。AI レビューがある月だけ選べる */
type PrintTarget = "both" | "report" | "review";

const PRINT_TARGETS = [
  { value: "both", label: "両方" },
  { value: "report", label: "レポートだけ" },
  { value: "review", label: "AIレビューだけ" },
] as const;

function ReportPage() {
  const month = resolveMonth(Route.useSearch());
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, 6));
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, 3));
  const { data: reviewState } = useSuspenseQuery(monthlyReviewQuery(month));
  const { data: reviews } = useSuspenseQuery(monthlyReviewsQuery());
  const [printChoice, setPrintChoice] = useState<PrintTarget>("both");
  const review = reviewState.review;
  const printTarget: PrintTarget = review ? printChoice : "report";
  const [wrapperRef, wrapperWidth] = useElementWidth<HTMLDivElement>(800);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  // 内容が A4 1枚に収まるかを測る（transform による縮小の影響を受けない offsetHeight を使う）
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setContentHeight(element.offsetHeight));
    observer.observe(element);
    setContentHeight(element.offsetHeight);
    return () => observer.disconnect();
  }, []);

  const scale = Math.min(1, wrapperWidth / SHEET_WIDTH_PX);
  const pages = Math.max(1, Math.ceil(contentHeight / CONTENT_HEIGHT_PX));
  const sheetHeight = Math.max(297 * MM, contentHeight + 20 * MM);

  return (
    <>
      <PageHeader
        title="ふりかえり"
        month={month}
        description="月に一度、ふたりで数字を眺めて話すためのページです。メモを書いて、AIレビューを読んで、レポートを残せます"
        actions={
          <div
            className={css({ display: "flex", gap: "2", flexWrap: "wrap", alignItems: "center" })}
          >
            <button
              type="button"
              className={cx(primaryButton, css({ minH: "44px" }))}
              onClick={() => window.print()}
            >
              <Printer size={18} aria-hidden="true" />
              印刷 / PDF保存
            </button>
          </div>
        }
      />
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", xl: "minmax(0, 1fr) 360px" },
          gap: "4",
          alignItems: "start",
        })}
      >
        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "3",
            minW: "0",
            order: { base: 2, xl: 1 },
          })}
        >
          <MonthlyReviewCard key={month} state={reviewState} />
          {/* 狭い画面では、レビューを読んだあとに過去の月へ進めるよう、ここに置く */}
          <div className={css({ display: { base: "block", xl: "none" } })}>
            <ReviewHistory reviews={reviews} month={month} />
          </div>
          <h2 className={cx("no-print", css({ fontSize: "md", fontWeight: "bold", mt: "1" }))}>
            印刷用レポート（A4）
          </h2>
          {review && (
            <div
              className={cx(
                "no-print",
                css({ display: "flex", flexDirection: "column", gap: "2", maxW: "420px" }),
              )}
            >
              <p className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" })}>
                印刷すると、このレポートの次のページに AI
                レビューが続きます。どちらかだけにもできます。
              </p>
              <Segmented
                label="印刷する内容"
                value={printChoice}
                options={PRINT_TARGETS}
                onChange={setPrintChoice}
              />
            </div>
          )}
          {pages > 1 && (
            <div className="no-print">
              <Notice>
                内容が多いため A4 1枚に収まりません（約{pages}
                ページになります）。メモやカテゴリの数を見直すか、そのまま複数ページで印刷してください。情報は省略していません。
              </Notice>
            </div>
          )}
          <div
            ref={wrapperRef}
            className={cx(
              "report-wrapper",
              printTarget === "review" && "no-print",
              css({ w: "100%", overflow: "hidden" }),
            )}
            style={{ height: sheetHeight * scale }}
            aria-label={`${formatYearMonthJa(month)}の月次レポートのプレビュー`}
          >
            <div
              className="paper report-sheet"
              style={{ transform: `scale(${scale})`, minHeight: sheetHeight }}
            >
              <ReportSheet ref={contentRef} detail={detail} trend={trend} assets={assets} />
            </div>
          </div>
          {review && printTarget !== "report" && (
            <div
              className={cx(
                "paper print-only review-sheet",
                printTarget === "both" && "review-sheet-next-page",
              )}
            >
              <ReviewSheet review={review} />
            </div>
          )}
          <Card title="データを書き出す" className="no-print">
            <p
              className={css({
                fontSize: "xs",
                color: "text.tertiary",
                mb: "3",
                lineHeight: "1.7",
              })}
            >
              {formatYearMonthJa(month)}の支出を、Excel で開ける CSV
              ファイルとして保存します。まだ入力していない日は空欄になります。
            </p>
            <div
              className={css({
                display: "flex",
                flexDirection: { base: "column", sm: "row" },
                gap: "2",
              })}
            >
              <a
                className={cx(secondaryButton, css({ textDecoration: "none" }))}
                href={`/api/export/daily-expenses?month=${month}`}
                download
              >
                <Download size={18} aria-hidden="true" />
                日別支出 CSV
              </a>
              <a
                className={cx(secondaryButton, css({ textDecoration: "none" }))}
                href={`/api/export/category-expenses?month=${month}`}
                download
              >
                <Download size={18} aria-hidden="true" />
                月別カテゴリ支出 CSV
              </a>
            </div>
            <p
              className={css({
                fontSize: "xs",
                color: "text.tertiary",
                mt: "4",
                lineHeight: "1.7",
              })}
            >
              何か月かの記録をまとめて AI（ChatGPT・Claude
              など）に渡し、アドバイスをもらうこともできます。
            </p>
            <TrendsLink section="export">期間をまとめて AI に相談する</TrendsLink>
          </Card>
        </div>
        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "4",
            minW: "0",
            order: { base: 1, xl: 2 },
          })}
        >
          <TalkPrompts detail={detail} monthEnd={assets.monthEnds.at(-1)} showEmpty />
          <MemoEditor key={month} detail={detail} />
          <div className={css({ display: { base: "none", xl: "block" } })}>
            <ReviewHistory reviews={reviews} month={month} />
          </div>
          <p
            className={cx(
              "no-print",
              css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" }),
            )}
          >
            「印刷 / PDF保存」を押して、印刷先に「PDF に保存」を選ぶと PDF にできます。
          </p>
        </div>
      </div>
    </>
  );
}
