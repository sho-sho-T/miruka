import {
  HouseholdCommandType,
  formatDateJa,
  formatYearMonthJa,
  todayInTokyo,
  type MonthlyReviewDto,
  type MonthlyReviewIndexItemDto,
  type MonthlyReviewStateDto,
  type ReviewFactsDto,
  type ReviewTopic,
} from "@contracts/household-public";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Gift,
  Heart,
  MessagesSquare,
  PiggyBank,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useConfirm } from "~/public/components/ui/confirm";
import { Card, Notice } from "~/public/components/ui/household";
import { primaryButton, secondaryButton } from "~/public/components/ui/primitives";
import { formatDateTime, formatSignedYen, formatYen } from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

import {
  CompareBars,
  CompareLegend,
  HistoryBar,
  ObservationFigure,
  ReviewGlance,
  SplitLegend,
  historyAmount,
} from "./review-figures";

const topicIcons: Record<ReviewTopic, LucideIcon> = {
  everyday: ShoppingBasket,
  special: Gift,
  trend: TrendingUp,
  assets: PiggyBank,
  rhythm: CalendarDays,
};

const topicLabels: Record<ReviewTopic, string> = {
  everyday: "ふだんの生活費",
  special: "この月ならでは",
  trend: "数か月の流れ",
  assets: "共通資産",
  rhythm: "日々の使い方",
};

const sectionLabel = css({
  display: "flex",
  alignItems: "center",
  gap: "1.5",
  fontSize: "xs",
  fontWeight: "bold",
  color: "text.tertiary",
  mb: "2",
});

function yen(value: number | null, empty = "未入力") {
  return value === null ? empty : formatYen(value);
}

function modelLabel(review: MonthlyReviewDto) {
  return review.model === "sample" ? "サンプル（AI は使っていません）" : "AI（Google Gemini）";
}

/** レビューを作るボタン。初回と作り直しで文言と確認を変える */
function GenerateButton({
  state,
  variant,
}: {
  state: MonthlyReviewStateDto;
  variant: "create" | "recreate";
}) {
  const command = useHouseholdCommand("AIレビューができました");
  const confirm = useConfirm();
  const month = formatYearMonthJa(state.month);
  const blocked =
    !state.canGenerate ||
    state.generator === "none" ||
    state.inProgress ||
    state.remainingToday <= 0;

  const run = async () => {
    if (
      variant === "recreate" &&
      !(await confirm({
        title: "レビューを作り直しますか？",
        description: `いまの${month}のレビューは、新しいものに置き換わります。`,
        confirmLabel: "作り直す",
      }))
    )
      return;
    command.mutate({ commandType: HouseholdCommandType.GenerateMonthlyReview, month: state.month });
  };

  if (command.isPending) {
    return (
      <div
        role="status"
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "3",
          p: "4",
          borderRadius: "lg",
          bg: "bg.accent.subtle",
          color: "text.secondary",
          fontSize: "sm",
          lineHeight: "1.7",
        })}
      >
        <Sparkles
          size={20}
          aria-hidden="true"
          className={css({
            color: "text.accent",
            flexShrink: 0,
            animation: "fadeIn 1.2s ease-in-out infinite alternate",
          })}
        />
        <span>
          {month}の記録とメモを読んで、レビューを書いています…
          <br />
          数分かかることがあります。このままお待ちください。
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={cx(
        variant === "create" ? primaryButton : secondaryButton,
        css({ minH: "48px", w: { base: "100%", sm: "auto" } }),
      )}
      disabled={blocked}
      onClick={() => void run()}
    >
      {variant === "create" ? (
        <Sparkles size={18} aria-hidden="true" />
      ) : (
        <RefreshCw size={18} aria-hidden="true" />
      )}
      {variant === "create" ? "AIレビューを作る" : "いまの記録で作り直す"}
    </button>
  );
}

/** いま作れない理由（あれば） */
function blockedReason(state: MonthlyReviewStateDto): string | null {
  if (state.generator === "none") {
    return "AIレビューは、まだ使えるように設定されていません（サーバーに GEMINI_API_KEY の登録が必要です）。";
  }
  if (!state.canGenerate) {
    return `${formatYearMonthJa(state.month)}の支出がまだ記録されていません。支出を入れると、レビューを作れるようになります。`;
  }
  if (state.inProgress) {
    return "いま、この月のレビューを作成中です。少し待ってから画面を読み込み直してください。";
  }
  if (state.remainingToday <= 0)
    return "きょう作れる回数の上限に達しました。あした、またお試しください。";
  return null;
}

function PrivacyNote({ state }: { state: MonthlyReviewStateDto }) {
  return (
    <p className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" })}>
      {state.generator === "sample"
        ? "ローカル確認用のサンプルを作ります（AI には送りません）。"
        : "作るときに、この月と過去1年分の金額の集計・カテゴリ名・メモを Google の Gemini に送ります。名前・メールアドレス・口座名は送りません。"}
    </p>
  );
}

/** まだレビューが無い月の案内 */
function ReviewIntro({ state }: { state: MonthlyReviewStateDto }) {
  const reason = blockedReason(state);
  return (
    <div className={css({ display: "flex", flexDirection: "column", gap: "3" })}>
      <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8" })}>
        記録とメモをもとに、AI
        がこの月をふりかえります。ふだんの生活費と、この月ならではの出費を分けて、
        数字やグラフだけでは気づきにくい流れや、ふたりで話すきっかけをお届けします。
      </p>
      {reason ? (
        <Notice tone="info">{reason}</Notice>
      ) : (
        state.missing.length > 0 && (
          <div
            className={css({
              p: "3",
              borderRadius: "md",
              bg: "bg.muted",
              fontSize: "sm",
              color: "text.secondary",
              lineHeight: "1.7",
            })}
          >
            <p className={css({ fontWeight: "bold", color: "text.primary" })}>
              そろえてから作ると、より確かなレビューになります
            </p>
            <ul className={css({ pl: "5", listStyle: "disc", mt: "1" })}>
              {state.missing.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
            <p className={css({ mt: "1", fontSize: "xs", color: "text.tertiary" })}>
              いまの記録のままでも作れます。あとで記録が変わったら、作り直せます。
            </p>
          </div>
        )
      )}
      <div>
        <GenerateButton state={state} variant="create" />
      </div>
      <PrivacyNote state={state} />
    </div>
  );
}

function IconBubble({ icon: Icon, tone }: { icon: LucideIcon; tone: "accent" | "brand" }) {
  return (
    <span
      aria-hidden="true"
      className={css({
        flexShrink: 0,
        w: "36px",
        h: "36px",
        borderRadius: "full",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        bg: tone === "accent" ? "bg.accent.subtle" : "bg.primary.subtle",
        color: tone === "accent" ? "text.accent" : "text.brand",
      })}
    >
      <Icon size={18} />
    </span>
  );
}

/** レビューの本文（画面用） */
function ReviewBody({ review }: { review: MonthlyReviewDto }) {
  const { content, facts } = review;
  // 同じ話題の観察が続いても、同じ図は最初の1件にだけ添える
  const figureIndexes = new Set(
    content.observations.flatMap((item, index) =>
      content.observations.findIndex((other) => other.topic === item.topic) === index
        ? [index]
        : [],
    ),
  );
  return (
    <div
      data-testid="review-body"
      className={css({ display: "flex", flexDirection: "column", gap: "5" })}
    >
      <div>
        <p
          className={css({
            fontSize: { base: "xl", md: "2xl" },
            fontWeight: "bold",
            lineHeight: "1.45",
            letterSpacing: "-0.01em",
          })}
          data-testid="review-headline"
        >
          {content.headline}
        </p>
        <p className={css({ mt: "2", fontSize: "md", lineHeight: "1.9", color: "text.secondary" })}>
          {content.summary}
        </p>
      </div>

      <ReviewGlance facts={facts} stats={glanceStats(facts)} />

      <section aria-label="気づいたこと">
        <h3 className={sectionLabel}>気づいたこと</h3>
        <ul
          className={css({ listStyle: "none", display: "flex", flexDirection: "column", gap: "4" })}
        >
          {content.observations.map((item, index) => (
            <li key={item.title} className={css({ display: "flex", gap: "3" })}>
              <IconBubble icon={topicIcons[item.topic]} tone="brand" />
              <div className={css({ minW: "0", flex: "1" })}>
                <p className={css({ fontSize: "xs", color: "text.tertiary", fontWeight: "bold" })}>
                  {topicLabels[item.topic]}
                </p>
                <p className={css({ fontWeight: "bold", lineHeight: "1.5" })}>{item.title}</p>
                <p
                  className={css({
                    mt: "1",
                    fontSize: "sm",
                    lineHeight: "1.9",
                    color: "text.secondary",
                    fontVariantNumeric: "tabular-nums",
                  })}
                >
                  {item.body}
                </p>
                {figureIndexes.has(index) && <ObservationFigure topic={item.topic} facts={facts} />}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {content.appreciations.length > 0 && (
        <section
          aria-label="よかったこと"
          className={css({ p: "4", borderRadius: "lg", bg: "bg.primary.subtle" })}
        >
          <h3 className={cx(sectionLabel, css({ color: "text.brand" }))}>
            <Heart size={14} aria-hidden="true" />
            よかったこと・続いていること
          </h3>
          <ul
            className={css({
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: "2",
              fontSize: "sm",
              lineHeight: "1.9",
            })}
          >
            {content.appreciations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
      )}

      <section
        aria-label="ふたりで話してみませんか"
        className={css({ p: "4", borderRadius: "lg", bg: "bg.accent.subtle" })}
      >
        <h3 className={cx(sectionLabel, css({ color: "text.accent" }))}>
          <MessagesSquare size={14} aria-hidden="true" />
          ふたりで話してみませんか
        </h3>
        <ul
          className={css({
            listStyle: "none",
            display: "flex",
            flexDirection: "column",
            gap: "2.5",
            fontSize: "md",
            lineHeight: "1.8",
            fontWeight: "bold",
          })}
        >
          {content.questions.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </section>

      {content.lookingAhead && (
        <section aria-label="来月に向けて" className={css({ display: "flex", gap: "3" })}>
          <IconBubble icon={ArrowRight} tone="accent" />
          <div>
            <h3 className={cx(sectionLabel, css({ mb: "0.5" }))}>来月に向けて</h3>
            <p className={css({ fontSize: "sm", lineHeight: "1.9", color: "text.secondary" })}>
              {content.lookingAhead}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

interface FigureRow {
  readonly label: string;
  readonly value: string;
  readonly hint?: string;
}

/** レビューの元にした数字のうち、要点だけ（画面の「元にした数字」と印刷の両方で使う） */
export function keyFigures(facts: ReviewFactsDto): FigureRow[] {
  const rows: FigureRow[] = [
    { label: "入金", value: yen(facts.totals.income) },
    {
      label: "支出",
      value: yen(facts.totals.expense),
      hint:
        facts.history.typicalExpense !== null
          ? `いつもの月 ${formatYen(facts.history.typicalExpense)}`
          : undefined,
    },
  ];
  if (facts.spending) {
    rows.push(
      {
        label: "ふだんの支出",
        value: formatYen(facts.spending.everydayTotal),
        hint:
          facts.spending.everydayDiff !== null
            ? `いつもの月より ${formatSignedYen(facts.spending.everydayDiff)}`
            : undefined,
      },
      {
        label: "この月ならではの支出",
        value: formatYen(facts.spending.occasionalTotal),
        hint: facts.spending.occasionalCategoryNames.join("・") || undefined,
      },
    );
  } else {
    rows.push({
      label: "入金と支出の差（参考）",
      value: facts.totals.balance === null ? "—" : formatSignedYen(facts.totals.balance),
    });
  }
  // 貯蓄の状況は単月ではなく中長期の動きで見るので、あれば1年・半年の増減を先に出す
  const longTerm =
    facts.assets.changeOverYear !== null
      ? { label: "共通資産（1年前から）", change: facts.assets.changeOverYear }
      : facts.assets.changeOverHalfYear !== null
        ? { label: "共通資産（半年前から）", change: facts.assets.changeOverHalfYear }
        : null;
  const monthEndHint =
    facts.assets.monthEndTotal !== null
      ? `月末 ${formatYen(facts.assets.monthEndTotal)}`
      : undefined;
  rows.push(
    longTerm
      ? { label: longTerm.label, value: formatSignedYen(longTerm.change), hint: monthEndHint }
      : {
          label: "共通資産（前月末から）",
          value: facts.assets.change === null ? "—" : formatSignedYen(facts.assets.change),
          hint: monthEndHint,
        },
  );
  return rows;
}

/** 見出しの下の帯に出す数字（支出と共通資産）。入金と内訳は帯の図や「元にした数字」で見せる */
function glanceStats(facts: ReviewFactsDto): FigureRow[] {
  return keyFigures(facts).filter(
    (row) => row.label === "支出" || row.label.startsWith("共通資産"),
  );
}

/** AI に渡した数字を見せる（レビューの数字がどこから来たかを確かめられるようにする） */
function FactsDisclosure({ facts }: { facts: ReviewFactsDto }) {
  const categories = facts.categories.filter((c) => c.amount !== null && c.amount > 0);
  const barMax = Math.max(...categories.flatMap((c) => [c.amount ?? 0, c.typicalAmount ?? 0]), 0);
  const hasTypical = categories.some((c) => c.typicalAmount !== null);
  return (
    <details className={css({ fontSize: "sm" })}>
      <summary
        className={css({
          cursor: "pointer",
          color: "text.secondary",
          fontWeight: "bold",
          minH: "44px",
          display: "flex",
          alignItems: "center",
          gap: "1",
          listStyle: "none",
          "&::-webkit-details-marker": { display: "none" },
        })}
      >
        <ChevronRight size={16} aria-hidden="true" className="disclosure-chevron" />
        レビューの元にした数字
      </summary>
      <div className={css({ pb: "2", color: "text.secondary", lineHeight: "1.7" })}>
        <p className={css({ fontSize: "xs", color: "text.tertiary", mb: "2" })}>
          金額はすべて、記録からアプリが計算したものです。AI
          には計算をさせていません。「いつもの月」は過去の月の真ん中の値です。
        </p>
        <dl
          className={css({
            display: "grid",
            gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" },
            columnGap: "4",
            rowGap: "2",
          })}
        >
          {keyFigures(facts).map((row) => (
            <div key={row.label}>
              <dt className={css({ fontSize: "xs", color: "text.tertiary" })}>{row.label}</dt>
              <dd
                className={css({
                  fontWeight: "bold",
                  color: "text.primary",
                  fontVariantNumeric: "tabular-nums",
                })}
              >
                {row.value}
                {row.hint && (
                  <span
                    className={css({
                      ml: "2",
                      fontWeight: "normal",
                      fontSize: "xs",
                      color: "text.tertiary",
                    })}
                  >
                    {row.hint}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {categories.length > 0 && hasTypical && (
          <div className={css({ mt: "3" })}>
            <CompareLegend />
          </div>
        )}
        {categories.length > 0 && (
          <div className={css({ overflowX: "auto", mt: hasTypical ? "1" : "3" })}>
            <table
              className={css({
                w: "100%",
                borderCollapse: "collapse",
                fontSize: "xs",
                fontVariantNumeric: "tabular-nums",
                "& th, & td": {
                  py: "1.5",
                  px: "2",
                  textAlign: "right",
                  whiteSpace: "nowrap",
                  borderBottom: "1px solid",
                  borderColor: "border.subtle",
                },
                "& th:first-child, & td:first-child": {
                  textAlign: "left",
                  pl: "0",
                  w: "100%",
                  whiteSpace: "normal",
                },
                "& th": { color: "text.tertiary", fontWeight: "bold" },
              })}
            >
              <thead>
                <tr>
                  <th>カテゴリ</th>
                  <th>この月</th>
                  <th>いつもの月</th>
                  <th>分け方</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.name}>
                    <td>
                      {c.name}
                      <CompareBars amount={c.amount ?? 0} typical={c.typicalAmount} max={barMax} />
                    </td>
                    <td>{yen(c.amount)}</td>
                    <td>{yen(c.typicalAmount, "—")}</td>
                    <td>
                      {c.kind === "everyday"
                        ? "ふだん"
                        : c.kind === "occasional"
                          ? "ならでは"
                          : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </details>
  );
}

/** AI 家計レビューのカード（ふりかえり画面用） */
export function MonthlyReviewCard({ state }: { state: MonthlyReviewStateDto }) {
  const { review } = state;
  const reason = blockedReason(state);
  return (
    <Card
      title={
        <span className={css({ display: "inline-flex", alignItems: "center", gap: "2" })}>
          <Sparkles size={18} aria-hidden="true" className={css({ color: "text.accent" })} />
          {formatYearMonthJa(state.month)}のAIレビュー
        </span>
      }
      className="no-print"
    >
      {review === null ? (
        <ReviewIntro state={state} />
      ) : (
        <div className={css({ display: "flex", flexDirection: "column", gap: "4" })}>
          <ReviewBody review={review} />
          <div
            className={css({
              borderTop: "1px solid",
              borderColor: "border.subtle",
              pt: "2",
              display: "flex",
              flexDirection: "column",
              gap: "2",
            })}
          >
            <FactsDisclosure facts={review.facts} />
            {state.isStale && (
              <>
                <Notice tone="info">
                  {state.staleReason === "premises"
                    ? "このレビューは、数字の読み方（入金・支出・共通資産の前提）を見直す前に作られたものです。新しい読み方で作り直せます（いまのレビューは置き換わります）。"
                    : "このレビューを作ったあとに、記録やメモが変わりました。いまの内容で作り直せます。"}
                  {reason && <span className={css({ display: "block", mt: "1" })}>{reason}</span>}
                </Notice>
                <div>
                  <GenerateButton state={state} variant="recreate" />
                </div>
              </>
            )}
            <p className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" })}>
              {modelLabel(review)}が作成 ・ {formatDateTime(review.generatedAt)}
              {review.generatedByName && `（${review.generatedByName}）`}
              {!state.isStale && " ・ 記録やメモを変えると、作り直せます"}
              <br />
              AI
              の文章には思い違いが含まれることがあります。気になる数字は「元にした数字」やグラフで確かめてください。
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}

/** これまでのレビュー（月の一覧）。過去のレビューを読み返す入口 */
export function ReviewHistory({
  reviews,
  month,
}: {
  reviews: readonly MonthlyReviewIndexItemDto[];
  month: string;
}) {
  if (reviews.length === 0) return null;
  const barMax = Math.max(...reviews.map((item) => historyAmount(item) ?? 0), 0);
  const hasSplit = reviews.some((item) => (item.occasionalTotal ?? 0) > 0);
  return (
    <Card title="これまでのAIレビュー" className="no-print">
      <ul className={css({ listStyle: "none", display: "flex", flexDirection: "column" })}>
        {reviews.map((item) => {
          const current = item.month === month;
          return (
            <li key={item.month}>
              <Link
                to="/report"
                search={{ month: item.month }}
                aria-current={current ? "page" : undefined}
                className={css({
                  display: "flex",
                  alignItems: "center",
                  gap: "2",
                  minH: "52px",
                  py: "2",
                  px: "2",
                  mx: "-2",
                  borderRadius: "md",
                  textDecoration: "none",
                  color: "text.primary",
                  bg: current ? "bg.muted" : "transparent",
                  _hover: { bg: "bg.muted" },
                })}
              >
                <span className={css({ flex: "1", minW: "0" })}>
                  <span
                    className={css({
                      display: "block",
                      fontSize: "xs",
                      color: "text.tertiary",
                      fontWeight: "bold",
                      fontVariantNumeric: "tabular-nums",
                    })}
                  >
                    {formatYearMonthJa(item.month)}
                  </span>
                  <span
                    className={css({
                      display: "block",
                      fontSize: "sm",
                      lineHeight: "1.5",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    })}
                  >
                    {item.headline}
                  </span>
                  <HistoryBar item={item} max={barMax} />
                </span>
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className={css({ color: "text.tertiary", flexShrink: 0 })}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      {barMax > 0 && (
        <div
          className={css({
            mt: "2",
            display: "flex",
            flexDirection: "column",
            gap: "1",
            fontSize: "xs",
            color: "text.tertiary",
            lineHeight: "1.6",
          })}
        >
          {hasSplit && <SplitLegend />}
          <p>棒の長さは、その月の支出の大きさです。</p>
        </div>
      )}
    </Card>
  );
}

function SheetSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="avoid-break" style={{ marginTop: "5mm" }}>
      <h2
        className={css({
          fontSize: "10.5pt",
          fontWeight: "bold",
          borderBottom: "1px solid #999",
          pb: "1mm",
          mb: "2mm",
        })}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * AI 家計レビューの印刷用レイアウト（A4 縦）。月次家計レポートの2枚目として、または単独で印刷する。
 * 単独でも読めるよう、元にした数字の要点を上に載せる。白黒でも読めるよう色に頼らない。
 */
export function ReviewSheet({ review }: { review: MonthlyReviewDto }) {
  const { content, facts } = review;
  return (
    <div data-testid="review-sheet">
      <header
        className={css({
          display: "flex",
          alignItems: "flex-end",
          borderBottom: "2px solid #222",
          pb: "2mm",
        })}
      >
        <div className={css({ flex: "1" })}>
          <div className={css({ fontSize: "8.5pt", color: "#555" })}>miruka AI家計レビュー</div>
          <h1 className={css({ fontSize: "18pt", fontWeight: "bold", lineHeight: "1.2" })}>
            {formatYearMonthJa(review.month)}
          </h1>
        </div>
        <div className={css({ fontSize: "8pt", color: "#555", textAlign: "right" })}>
          作成日 {formatDateJa(todayInTokyo(new Date(review.generatedAt)))}
          <br />
          {facts.isClosed ? "月が終わったあとの記録から作成" : "月の途中の記録から作成"}
        </div>
      </header>

      <p className={css({ fontSize: "15pt", fontWeight: "bold", lineHeight: "1.45", mt: "5mm" })}>
        {content.headline}
      </p>
      <p className={css({ fontSize: "10.5pt", lineHeight: "1.8", mt: "2mm" })}>{content.summary}</p>

      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: "2mm",
          mt: "4mm",
        })}
      >
        {keyFigures(facts).map((row) => (
          <div
            key={row.label}
            className={css({ border: "1px solid #bbb", borderRadius: "2px", p: "1.5mm" })}
          >
            <div className={css({ fontSize: "7.5pt", color: "#555" })}>{row.label}</div>
            <div
              className={css({
                fontSize: "10.5pt",
                fontWeight: "bold",
                fontVariantNumeric: "tabular-nums",
              })}
            >
              {row.value}
            </div>
            {row.hint && (
              <div className={css({ fontSize: "7pt", color: "#555", lineHeight: "1.3" })}>
                {row.hint}
              </div>
            )}
          </div>
        ))}
      </div>

      <SheetSection title="気づいたこと">
        {content.observations.map((item) => (
          <div key={item.title} className="avoid-break" style={{ marginTop: "2.5mm" }}>
            <p className={css({ fontSize: "10.5pt", fontWeight: "bold" })}>
              {item.title}
              <span
                className={css({ ml: "2mm", fontSize: "8pt", fontWeight: "normal", color: "#555" })}
              >
                {topicLabels[item.topic]}
              </span>
            </p>
            <p className={css({ fontSize: "10pt", lineHeight: "1.75" })}>{item.body}</p>
          </div>
        ))}
      </SheetSection>

      {content.appreciations.length > 0 && (
        <SheetSection title="よかったこと・続いていること">
          <ul
            className={css({ pl: "5mm", listStyle: "disc", fontSize: "10pt", lineHeight: "1.75" })}
          >
            {content.appreciations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </SheetSection>
      )}

      <SheetSection title="ふたりで話してみませんか">
        <ul
          className={css({
            listStyle: "none",
            fontSize: "10.5pt",
            lineHeight: "1.75",
            "& li": {
              border: "1px solid #bbb",
              borderRadius: "2px",
              p: "2mm 3mm",
              mt: "2mm",
              fontWeight: "bold",
            },
          })}
        >
          {content.questions.map((text) => (
            <li key={text} className="avoid-break">
              {text}
            </li>
          ))}
        </ul>
      </SheetSection>

      {content.lookingAhead && (
        <SheetSection title="来月に向けて">
          <p className={css({ fontSize: "10pt", lineHeight: "1.75" })}>{content.lookingAhead}</p>
        </SheetSection>
      )}

      <p
        className={css({
          mt: "6mm",
          pt: "2mm",
          borderTop: "0.5px solid #999",
          fontSize: "7.5pt",
          color: "#555",
          lineHeight: "1.6",
        })}
      >
        このレビューは、miruka の記録とメモをもとに{modelLabel(review)}
        が作成しました。金額は記録からアプリが計算したものです。「いつもの月」は過去の月の真ん中の値、
        「ふだんの支出」はほぼ毎月あるカテゴリの合計、「この月ならではの支出」はある月のほうが少ないカテゴリの合計です。
        文章には思い違いが含まれることがあります。
      </p>
    </div>
  );
}

/**
 * ホームに出す、AI レビューへの入口。
 * レビューがある月は見出しを、記録がそろった月はレビューを作れることを知らせる。それ以外は何も出さない。
 */
export function ReviewTeaser({
  month,
  reviews,
  isFinal,
}: {
  month: string;
  reviews: readonly MonthlyReviewIndexItemDto[];
  /** その月の記録がそろっているか */
  isFinal: boolean;
}) {
  const review = reviews.find((item) => item.month === month);
  if (!review && !isFinal) return null;
  return (
    <Link
      to="/report"
      search={{ month }}
      data-testid="review-teaser"
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "3",
        p: "4",
        borderRadius: "xl",
        bg: "bg.accent.subtle",
        color: "text.primary",
        textDecoration: "none",
        transitionProperty: "transform",
        transitionDuration: "fast",
        _active: { transform: "scale(0.99)" },
      })}
    >
      <span
        aria-hidden="true"
        className={css({
          flexShrink: 0,
          w: "40px",
          h: "40px",
          borderRadius: "full",
          bg: "bg.surface",
          color: "text.accent",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <Sparkles size={20} />
      </span>
      <span className={css({ flex: "1", minW: "0" })}>
        <span
          className={css({
            display: "block",
            fontSize: "xs",
            fontWeight: "bold",
            color: "text.accent",
          })}
        >
          {formatYearMonthJa(month)}のAIレビュー
        </span>
        <span
          className={css({
            display: "block",
            fontSize: "sm",
            fontWeight: "bold",
            lineHeight: "1.6",
          })}
        >
          {review ? review.headline : "記録がそろいました。AIレビューでふりかえってみませんか"}
        </span>
      </span>
      <ChevronRight
        size={18}
        aria-hidden="true"
        className={css({ color: "text.tertiary", flexShrink: 0 })}
      />
    </Link>
  );
}
