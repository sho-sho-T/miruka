import {
  formatYearMonthJa,
  MAX_PERIOD_MONTHS,
  monthRange,
  monthsBetween,
  type PeriodSummaryDto,
} from "@contracts/household-public";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChartLine, ChevronRight, Copy, Download, Info } from "lucide-react";
import { useState } from "react";

import { PremisesNote } from "~/public/components/features/premises";
import { Amount, Card, Stat } from "~/public/components/ui/household";
import {
  chipButtonSelected,
  chipButtonTonal,
  primaryButton,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useToast } from "~/public/components/ui/toast";
import { formatSignedYen } from "~/public/lib/format";
import { PERIOD_PRESETS, type Period, type PeriodPreset } from "~/public/lib/period";
import { householdKeys } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

/** 推移ページの各カードの位置（ほかの画面からのリンク先） */
export type TrendsSection = "income" | "category" | "assets" | "export";

const trendsLinkClass = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "1",
  minH: "36px",
  fontSize: "xs",
  fontWeight: "bold",
  whiteSpace: "nowrap",
});

/** ほかの画面から、推移ページの該当するカードへ移るリンク */
export function TrendsLink({
  section,
  children,
  className,
}: {
  section: TrendsSection;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      to="/trends"
      search={{}}
      hash={section}
      className={cx("no-print", trendsLinkClass, className)}
    >
      <ChartLine size={14} aria-hidden="true" />
      {children}
      <ChevronRight size={14} aria-hidden="true" />
    </Link>
  );
}

function periodText(period: Period) {
  const count = monthsBetween(period.from, period.to);
  const range =
    period.from === period.to
      ? formatYearMonthJa(period.from)
      : `${formatYearMonthJa(period.from)}〜${formatYearMonthJa(period.to)}`;
  return `${range}（${count}か月）`;
}

const monthSelectClass = css({
  minH: "44px",
  px: "3",
  border: "1px solid",
  borderColor: "border.default",
  borderRadius: "md",
  bg: "bg.raised",
  color: "text.primary",
  fontSize: "16px",
  fontVariantNumeric: "tabular-nums",
  cursor: "pointer",
});

/** 期間の選択。ページ全体（グラフと書き出し）で共有する */
export function PeriodPicker({
  preset,
  period,
  current,
  onPresetChange,
  onCustomChange,
}: {
  preset: PeriodPreset;
  period: Period;
  current: string;
  onPresetChange: (preset: PeriodPreset) => void;
  onCustomChange: (period: Period) => void;
}) {
  const months = monthRange(current, MAX_PERIOD_MONTHS).toReversed();
  // 新しい期間の読み込み中も、選んだ月をすぐに表示し、続けて変えたときに古い値で上書きしない
  const [draft, setDraft] = useState(period);
  const [shown, setShown] = useState(period);
  if (shown.from !== period.from || shown.to !== period.to) {
    // 読み込みが終わって期間が変わったら、それに合わせる（描画中に state を合わせる React の書き方）
    setShown(period);
    setDraft(period);
  }
  const changeCustom = (next: Period) => {
    setDraft(next);
    onCustomChange(next);
  };
  return (
    <Card as="div">
      <div className={css({ display: "flex", flexDirection: "column", gap: "3" })}>
        <div
          role="radiogroup"
          aria-label="期間"
          className={css({ display: "flex", flexWrap: "wrap", gap: "2" })}
        >
          {PERIOD_PRESETS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={option.value === preset}
              className={option.value === preset ? chipButtonSelected : chipButtonTonal}
              onClick={() => onPresetChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <div
            className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2" })}
          >
            <label>
              <span className={css({ srOnly: true })}>開始月</span>
              <select
                className={monthSelectClass}
                value={draft.from}
                onChange={(event) => changeCustom({ ...draft, from: event.target.value })}
              >
                {months.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatYearMonthJa(ym)}
                  </option>
                ))}
              </select>
            </label>
            <span aria-hidden="true">〜</span>
            <label>
              <span className={css({ srOnly: true })}>終了月</span>
              <select
                className={monthSelectClass}
                value={draft.to}
                onChange={(event) => changeCustom({ ...draft, to: event.target.value })}
              >
                {months.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatYearMonthJa(ym)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <p
          data-testid="trends-period"
          className={css({ fontSize: "sm", fontWeight: "bold", color: "text.secondary" })}
        >
          {periodText(period)}
        </p>
      </div>
    </Card>
  );
}

function averageHint(months: number) {
  return months === 0 ? "終わった月の記録がそろうと出ます" : `終わった${months}か月の平均`;
}

function typicalHint(months: number, typical: number | null) {
  return typical === null ? "終わった月が3か月そろうと出ます" : `終わった${months}か月の真ん中の値`;
}

/**
 * 期間のまとめ。支出の状況は支出から、貯蓄の状況は共通資産の増減から見る。
 * 月平均は臨時の入金や一時的な大きな支出に引っ張られるので、「いつもの月」（中央値）を並べる。
 * 入金と支出の差は、範囲の違う数字の差なので参考として小さく添える（docs/DESIGN.md 10章）。
 */
export function PeriodSummaryCard({ summary }: { summary: PeriodSummaryDto }) {
  const assets = summary.assets;
  return (
    <Card title="この期間のまとめ">
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: {
            base: "repeat(2, minmax(0, 1fr))",
            md: "repeat(3, minmax(0, 1fr))",
          },
          gap: "4",
        })}
      >
        <Stat label="支出の合計" hint={`${summary.expenseMonths}か月分`}>
          <Amount value={summary.expenseTotal} emptyLabel="—" />
        </Stat>
        <Stat label="月平均の支出" hint={averageHint(summary.averageExpenseMonths)}>
          <Amount value={summary.averageExpense} emptyLabel="—" />
        </Stat>
        <Stat
          label="いつもの月の支出"
          hint={typicalHint(summary.averageExpenseMonths, summary.typicalExpense)}
        >
          <Amount value={summary.typicalExpense} emptyLabel="—" />
        </Stat>
        <Stat label="入金の合計" hint={`${summary.incomeMonths}か月分`}>
          <Amount value={summary.incomeTotal} emptyLabel="—" />
        </Stat>
        <Stat label="月平均の入金" hint={averageHint(summary.averageIncomeMonths)}>
          <Amount value={summary.averageIncome} emptyLabel="—" />
        </Stat>
        <Stat
          label="いつもの月の入金"
          hint={typicalHint(summary.averageIncomeMonths, summary.typicalIncome)}
        >
          <Amount value={summary.typicalIncome} emptyLabel="—" />
        </Stat>
        <Stat
          label="共通資産の増減"
          hint={
            assets
              ? `${formatYearMonthJa(assets.startMonth)}末 → ${formatYearMonthJa(assets.endMonth)}末（${assets.months}か月）`
              : "月末残高が2か月分そろうと出ます"
          }
        >
          <Amount value={assets?.change ?? null} signed emptyLabel="—" />
        </Stat>
        <Stat label="共通資産の増減（1か月あたり）" hint="預金残高の増減です">
          <Amount value={assets?.changePerMonth ?? null} signed emptyLabel="—" />
        </Stat>
      </div>
      <p
        data-testid="period-reference"
        className={css({ fontSize: "xs", color: "text.tertiary", mt: "3", lineHeight: "1.7" })}
      >
        月平均には、臨時の入金や一時的な大きな支出も含まれます。
        {summary.balanceTotal !== null &&
          `参考: 入金と支出の差の合計は ${formatSignedYen(summary.balanceTotal)}（両方そろった${summary.balanceMonths}か月分）。入金は共通口座に入ったお金だけ、支出は個人の現金払いも含むので、黒字・赤字や貯蓄額を表すものではありません。`}
      </p>
      <PremisesNote className={css({ mt: "3" })} />
    </Card>
  );
}

function exportUrl(period: Period, download = false) {
  const params = new URLSearchParams({ from: period.from, to: period.to });
  if (download) params.set("download", "1");
  return `/api/export/records?${params.toString()}`;
}

async function fetchExport(period: Period): Promise<string> {
  const response = await fetch(exportUrl(period), { credentials: "same-origin" });
  if (!response.ok) throw new Error((await response.text()) || "書き出せませんでした");
  return response.text();
}

/**
 * クリップボードにコピーする。Safari は非同期処理のあとの writeText を拒むため、
 * 使えるときは ClipboardItem に「あとで届く中身」を渡してクリック直後に書き込みを始める。
 */
async function copyExport(period: Period): Promise<void> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    const blob = fetchExport(period).then((text) => new Blob([text], { type: "text/plain" }));
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
    return;
  }
  await navigator.clipboard.writeText(await fetchExport(period));
}

/** AI（ChatGPT・Claude など）に渡すための、期間の記録の書き出し */
export function RecordExportCard({ period }: { period: Period }) {
  const toast = useToast();
  const [copying, setCopying] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const preview = useQuery({
    queryKey: [...householdKeys.all, "record-export", period.from, period.to],
    queryFn: () => fetchExport(period),
    enabled: previewOpen,
  });

  const copy = async () => {
    setCopying(true);
    try {
      await copyExport(period);
      toast({ message: "コピーしました。AI のチャットに貼り付けてください", tone: "success" });
    } catch {
      toast({
        message: "コピーできませんでした。ファイルを保存して添付してください",
        tone: "error",
      });
    } finally {
      setCopying(false);
    }
  };

  return (
    <Card title="AIに相談するための記録">
      <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8" })}>
        {periodText(period)}
        の記録を、AI に渡しやすい形（Markdown）にまとめます。ChatGPT や Claude
        などにファイルを添付するか、コピーして貼り付けて、アドバイスをもらうのに使えます。
      </p>
      <ul
        className={css({
          fontSize: "xs",
          color: "text.tertiary",
          lineHeight: "1.8",
          mt: "2",
          pl: "4",
          listStyleType: "disc",
        })}
      >
        <li>
          含まれるもの:
          数字の前提・入金・支出（日別は全日）・カテゴリ別の支出・月末残高・期間のまとめ・月ごとのメモ
        </li>
      </ul>
      <p
        className={css({
          display: "flex",
          gap: "1.5",
          alignItems: "flex-start",
          fontSize: "xs",
          color: "text.tertiary",
          lineHeight: "1.7",
          mt: "2",
        })}
      >
        <Info size={14} aria-hidden="true" className={css({ flexShrink: 0, mt: "0.5" })} />
        記録した人の名前は含めません。口座の名前は「メイン口座」「貯蓄口座」に置き換えます。メモはそのまま含まれるので、渡す前に中身を確認してください。
      </p>
      <div
        className={css({
          display: "flex",
          flexDirection: { base: "column", sm: "row" },
          gap: "2",
          mt: "4",
        })}
      >
        <a
          className={cx(primaryButton, css({ textDecoration: "none" }))}
          href={exportUrl(period, true)}
          download
        >
          <Download size={18} aria-hidden="true" />
          ファイルを保存（.md）
        </a>
        <button type="button" className={secondaryButton} onClick={copy} disabled={copying}>
          <Copy size={18} aria-hidden="true" />
          {copying ? "コピーしています…" : "コピー"}
        </button>
      </div>
      <details
        className={css({ mt: "4" })}
        onToggle={(event) => setPreviewOpen(event.currentTarget.open)}
      >
        <summary
          className={css({
            cursor: "pointer",
            fontSize: "sm",
            fontWeight: "bold",
            color: "text.brand",
            minH: "36px",
            display: "flex",
            alignItems: "center",
          })}
        >
          中身を確認する
        </summary>
        <pre
          data-testid="record-export-preview"
          className={css({
            mt: "2",
            p: "3",
            maxH: "480px",
            overflow: "auto",
            bg: "bg.muted",
            borderRadius: "md",
            fontSize: "xs",
            lineHeight: "1.6",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          })}
        >
          {preview.isPending
            ? "読み込んでいます…"
            : preview.isError
              ? "読み込めませんでした。もう一度開き直してください"
              : preview.data}
        </pre>
      </details>
    </Card>
  );
}
