import { formatYearMonthJa } from "@contracts/household-public";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { MemoEditor } from "~/public/components/features/memo-editor";
import { ReportSheet } from "~/public/components/features/report-sheet";
import { Card, Notice, PageHeader } from "~/public/components/ui/household";
import { primaryButton, secondaryButton } from "~/public/components/ui/primitives";
import { useElementWidth } from "~/public/hooks/use-element-width";
import { resolveMonth, validateMonthSearch } from "~/public/lib/month";
import { assetOverviewQuery, monthDetailQuery, monthlyTrendQuery } from "~/public/lib/queries";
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
    ]),
  head: () => ({ meta: [{ title: "月次レポート | miruka" }] }),
  component: ReportPage,
});

function ReportPage() {
  const month = resolveMonth(Route.useSearch());
  const { data: detail } = useSuspenseQuery(monthDetailQuery(month));
  const { data: trend } = useSuspenseQuery(monthlyTrendQuery(month, 6));
  const { data: assets } = useSuspenseQuery(assetOverviewQuery(month, 3));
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
        title="月次レポート"
        month={month}
        description="夫婦で振り返るための A4 1枚のレポート"
        actions={
          <div className={css({ display: "flex", gap: "2", flexWrap: "wrap" })}>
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
            className={cx("report-wrapper", css({ w: "100%", overflow: "hidden" }))}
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
          <MemoEditor key={month} detail={detail} />
          <Card title="CSV で書き出す" className="no-print">
            <p
              className={css({
                fontSize: "xs",
                color: "text.tertiary",
                mb: "3",
                lineHeight: "1.7",
              })}
            >
              {formatYearMonthJa(month)}の支出を CSV（UTF-8 BOM 付き・Excel
              対応）で保存します。未入力は空欄、0円は 0 になります。
            </p>
            <div className={css({ display: "flex", flexDirection: "column", gap: "2" })}>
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
          </Card>
          <p
            className={cx(
              "no-print",
              css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" }),
            )}
          >
            「印刷 / PDF保存」から、印刷先で「PDF に保存」を選ぶと PDF
            として保存できます。スマートフォンでは共有メニューの「プリント」からも保存できます。
          </p>
        </div>
      </div>
    </>
  );
}
