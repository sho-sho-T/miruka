import {
  addMonths,
  dayOfWeek,
  formatYearMonthJa,
  type AssetOverviewDto,
  type AssetTrendDto,
  type MonthDetailDto,
  type MonthEndBalanceDto,
} from "@contracts/household-public";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ChevronRight,
  CircleDashed,
  MessagesSquare,
  NotebookPen,
  PartyPopper,
  PenLine,
  PiggyBank,
  Sparkles,
  Sprout,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { Amount, Card, StatusBadge } from "~/public/components/ui/household";
import {
  chipButton,
  chipButtonTonal,
  primaryButton,
  secondaryButton,
} from "~/public/components/ui/primitives";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import {
  WEEKDAYS,
  amountToInput,
  formatDateShort,
  formatSignedYen,
  formatYen,
} from "~/public/lib/format";
import {
  buildRecordSteps,
  buildTalkPrompts,
  formatRelativeDay,
  recentActivity,
  type RecordStep,
  type SpendingPace,
  type TalkPromptKind,
} from "~/public/lib/insights";
import { css, cx } from "~/styled-system/css";

import { AmountField } from "./amount-field";
import { useSaveDailyExpenses } from "./daily-expenses";
import { MemoForm } from "./memo-editor";
import { useAmountDrafts } from "./use-amount-drafts";

const moreLink = css({
  fontSize: "xs",
  fontWeight: "bold",
  display: "inline-flex",
  alignItems: "center",
  minH: "36px",
  whiteSpace: "nowrap",
});

function dayLabel(date: string, today: string) {
  if (date === today) return "きょう";
  const diff = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000,
  );
  return diff === 1 ? "きのう" : `${diff}日前`;
}

/**
 * きょうの支出をホームからそのまま記録する。
 * 毎日開いて 1 つ数字を入れるだけ、を最短にするためのカード。
 * 直近でまだ入力していない日があれば、一緒に並べる（責めずに、ついでに埋められるように）。
 */
export function TodayEntry({ detail }: { detail: MonthDetailDto }) {
  const today = detail.today;
  const server = useMemo(
    () =>
      new Map(detail.dailyExpenses.map((d) => [d.date, { value: d.amount, version: d.version }])),
    [detail.dailyExpenses],
  );
  const serverOf = useCallback(
    (date: string) => server.get(date) ?? { value: null, version: null },
    [server],
  );
  const drafts = useAmountDrafts(serverOf);
  useUnsavedGuard(drafts.dirty);
  const { save, saving } = useSaveDailyExpenses(detail.month, drafts);
  const [editingToday, setEditingToday] = useState(false);

  // 直近7日（この月の中だけ）
  const todayDay = Number(today.slice(8));
  const week = Array.from({ length: Math.min(7, todayDay) }, (_, i) => {
    const day = todayDay - i;
    return `${detail.month}-${String(day).padStart(2, "0")}`;
  }).toReversed();
  const todayRecord = detail.dailyExpenses.find((d) => d.date === today);
  // 入力欄を出す日: きょう（未入力か「直す」を押したとき）と、直近の未入力の日（新しい順に2日まで）
  // まだ何も記録していない月（使いはじめ）は、さかのぼりを求めず、きょうの分だけにする
  const gaps =
    server.size === 0
      ? []
      : week
          .filter((date) => date !== today && !server.has(date))
          .toReversed()
          .slice(0, 2);
  const showToday = !todayRecord || editingToday;
  const rows = [...(showToday ? [today] : []), ...gaps];
  const hasErrors = Object.keys(drafts.errors).length > 0;
  const submit = () => {
    if (!drafts.dirty || hasErrors || drafts.changes.length === 0 || saving) return;
    void save(() => setEditingToday(false));
  };

  return (
    <Card
      title="きょうの支出"
      action={
        <Link to="/expenses" search={{ month: undefined, tab: undefined }} className={moreLink}>
          まとめて入力
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      }
    >
      <WeekStrip week={week} today={today} entered={(date) => server.has(date)} />

      {todayRecord && !editingToday && (
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "3",
            mt: "3",
            px: "3",
            py: "2.5",
            borderRadius: "md",
            bg: "success.subtle",
          })}
        >
          <span
            aria-hidden="true"
            className={css({
              flexShrink: 0,
              w: "32px",
              h: "32px",
              borderRadius: "full",
              bg: "bg.primary",
              color: "text.onPrimary",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "checkPop token(durations.slow) token(easings.emphasized)",
            })}
          >
            <Check size={18} strokeWidth={3} />
          </span>
          <div className={css({ flex: "1", minW: "0" })}>
            <div className={css({ fontSize: "xs", color: "success.text", fontWeight: "bold" })}>
              きょうの分は記録済み
              {todayRecord.updatedByName && `（${todayRecord.updatedByName}）`}
            </div>
            <div
              className={css({
                fontSize: "xl",
                fontWeight: "bold",
                fontVariantNumeric: "tabular-nums",
                lineHeight: "1.3",
              })}
            >
              {formatYen(todayRecord.amount)}
            </div>
          </div>
          <button type="button" className={chipButton} onClick={() => setEditingToday(true)}>
            <PenLine size={16} aria-hidden="true" />
            直す
          </button>
        </div>
      )}

      {rows.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className={css({ mt: "3", display: "flex", flexDirection: "column", gap: "2" })}
        >
          {gaps.length > 0 && !showToday && (
            <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
              まだの日があれば、ついでにどうぞ。
            </p>
          )}
          {rows.map((date, index) => {
            const id = `today-${date}`;
            const error = drafts.errors[date];
            const text = drafts.textOf(date, amountToInput);
            return (
              <div key={date}>
                <div
                  className={css({
                    display: "grid",
                    gridTemplateColumns: "72px minmax(0, 1fr) auto",
                    alignItems: "center",
                    gap: "2",
                  })}
                >
                  <label htmlFor={id} className={css({ minW: "0", lineHeight: "1.3" })}>
                    <span className={css({ display: "block", fontSize: "sm", fontWeight: "bold" })}>
                      {dayLabel(date, today)}
                    </span>
                    <span
                      className={css({
                        display: "block",
                        fontSize: "xs",
                        color: "text.tertiary",
                        fontVariantNumeric: "tabular-nums",
                      })}
                    >
                      {formatDateShort(date)}
                    </span>
                  </label>
                  <AmountField
                    id={id}
                    index={index}
                    group="today"
                    value={text}
                    invalid={!!error}
                    changed={date in drafts.drafts}
                    describedBy={error ? `${id}-error` : undefined}
                    placeholder="金額"
                    enterKeyHint={index === rows.length - 1 ? "done" : "next"}
                    onChange={(value) => drafts.setText(date, value)}
                    label={`${dayLabel(date, today)} ${formatDateShort(date)}の支出`}
                  />
                  <button
                    type="button"
                    aria-label={`${formatDateShort(date)}は支出なし（0円）にする`}
                    aria-pressed={text === "0"}
                    className={cx(chipButtonTonal, css({ minH: "44px", borderRadius: "md" }))}
                    onClick={() => drafts.setText(date, "0")}
                  >
                    支出なし
                  </button>
                </div>
                {error && (
                  <div
                    id={`${id}-error`}
                    className={css({ fontSize: "xs", color: "error.text", mt: "1", pl: "80px" })}
                  >
                    {error}
                  </div>
                )}
              </div>
            );
          })}
          <div className={css({ display: "flex", gap: "2", mt: "1" })}>
            {(drafts.dirty || editingToday) && (
              <button
                type="button"
                className={cx(secondaryButton, css({ minH: "48px" }))}
                disabled={saving}
                onClick={() => {
                  drafts.reset();
                  setEditingToday(false);
                }}
              >
                やめる
              </button>
            )}
            <button
              type="submit"
              className={cx(primaryButton, css({ flex: "1" }))}
              disabled={!drafts.dirty || hasErrors || drafts.changes.length === 0 || saving}
            >
              {saving ? "保存中…" : "記録する"}
            </button>
          </div>
          <p className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.7" })}>
            家計簿アプリに出ている「その日の合計」を写すだけで大丈夫です。
          </p>
        </form>
      )}
    </Card>
  );
}

/** 直近7日の記録のようす。連続日数などは数えない（途切れても責めない） */
function WeekStrip({
  week,
  today,
  entered,
}: {
  week: readonly string[];
  today: string;
  entered: (date: string) => boolean;
}) {
  const count = week.filter(entered).length;
  return (
    <div>
      <ol
        aria-label={`直近${week.length}日のうち${count}日を記録済み`}
        className={css({ listStyle: "none", display: "flex", gap: "1.5" })}
      >
        {week.map((date) => {
          const done = entered(date);
          const isToday = date === today;
          return (
            <li
              key={date}
              aria-hidden="true"
              className={css({
                flex: "1",
                maxW: "48px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "1",
              })}
            >
              <span
                className={css({
                  fontSize: "11px",
                  fontWeight: isToday ? "bold" : "normal",
                  color: isToday ? "text.brand" : "text.tertiary",
                })}
              >
                {isToday ? "今日" : WEEKDAYS[dayOfWeek(date)]}
              </span>
              <span
                className={css({
                  w: "28px",
                  h: "28px",
                  borderRadius: "full",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "xs",
                  fontWeight: "bold",
                  fontVariantNumeric: "tabular-nums",
                  bg: done ? "bg.primary" : "transparent",
                  color: done ? "text.onPrimary" : "text.tertiary",
                  borderWidth: "1.5px",
                  borderStyle: done ? "solid" : "dashed",
                  borderColor: done ? "transparent" : isToday ? "border.primary" : "border.default",
                })}
              >
                {done ? <Check size={15} strokeWidth={3} /> : Number(date.slice(8))}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CompareBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number | null;
  max: number;
  color: string;
}) {
  return (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: "36px minmax(0, 1fr) auto",
        alignItems: "center",
        gap: "2",
      })}
    >
      <span className={css({ fontSize: "xs", fontWeight: "bold", color: "text.secondary" })}>
        {label}
      </span>
      <span
        aria-hidden="true"
        className={css({ h: "10px", borderRadius: "full", bg: "bg.muted", overflow: "hidden" })}
      >
        {value !== null && value > 0 && (
          <span
            style={{ width: `${Math.max(2, (value / max) * 100)}%`, background: color }}
            className={css({ display: "block", h: "100%", borderRadius: "full" })}
          />
        )}
      </span>
      <span
        className={css({
          fontSize: "md",
          fontWeight: "bold",
          fontVariantNumeric: "tabular-nums",
          minW: "104px",
          textAlign: "right",
        })}
      >
        <Amount value={value} emptyLabel="これから" />
      </span>
    </div>
  );
}

const stepTargets = {
  daily: { to: "/expenses", tab: undefined },
  category: { to: "/expenses", tab: "category" },
  difference: { to: "/expenses", tab: "category" },
  income: { to: "/income", tab: undefined },
  balance: { to: "/assets", tab: undefined },
} as const;

function StepRow({ step, month }: { step: RecordStep; month: string }) {
  const target = stepTargets[step.key];
  const content = (
    <>
      <span
        aria-hidden="true"
        className={css({
          flexShrink: 0,
          w: "24px",
          h: "24px",
          borderRadius: "full",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          bg: step.done ? "bg.primary" : "transparent",
          color: step.done ? "text.onPrimary" : "text.tertiary",
        })}
      >
        {step.done ? <Check size={14} strokeWidth={3} /> : <CircleDashed size={20} />}
      </span>
      <span className={css({ flex: "1", minW: "0" })}>
        <span
          className={css({
            display: "block",
            fontSize: "sm",
            fontWeight: "bold",
            color: "text.primary",
          })}
        >
          {step.label}
          <span className={css({ srOnly: true })}>{step.done ? "（完了）" : "（まだ）"}</span>
        </span>
        <span
          className={css({
            display: "block",
            fontSize: "xs",
            color: "text.tertiary",
            fontWeight: "normal",
            fontVariantNumeric: "tabular-nums",
          })}
        >
          {step.detail}
        </span>
      </span>
      <ChevronRight
        size={18}
        aria-hidden="true"
        className={css({ color: "text.tertiary", flexShrink: 0 })}
      />
    </>
  );
  const className = css({
    display: "flex",
    alignItems: "center",
    gap: "3",
    minH: "52px",
    py: "1.5",
    px: "2",
    mx: "-2",
    borderRadius: "md",
    textDecoration: "none",
    color: "text.primary",
    transitionProperty: "background-color",
    transitionDuration: "fast",
    _hover: { bg: "bg.subtle", color: "text.primary" },
    _active: { bg: "bg.muted" },
  });
  if (target.to === "/expenses") {
    return (
      <Link to="/expenses" search={{ month, tab: target.tab }} className={className}>
        {content}
      </Link>
    );
  }
  if (target.to === "/income") {
    return (
      <Link to="/income" search={{ month }} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <Link to="/assets" search={{ month }} hash="record" className={className}>
      {content}
    </Link>
  );
}

/**
 * その月のようす。入金・支出と「いつもの月」の支出、記録がどこまで揃っているか。
 * 入金 − 支出は、範囲の違う数字の差なのでここには出さない（docs/DESIGN.md 10章）。
 * 「未入力」の一覧ではなく「次にすること」として見せる。
 */
export function MonthGlance({
  detail,
  monthEnd,
  pace,
  isCurrentMonth,
  typicalExpense,
}: {
  detail: MonthDetailDto;
  /** ほかの終わった月の支出の中央値。月数が足りなければ null */
  typicalExpense: number | null;
  monthEnd: MonthEndBalanceDto | undefined;
  pace: SpendingPace | null;
  isCurrentMonth: boolean;
}) {
  const s = detail.summary;
  const prev = detail.previousSummary;
  const steps = buildRecordSteps(s, monthEnd);
  const todo = steps.filter((step) => !step.done && !step.later);
  const allDone = steps.every((step) => step.done);
  const max = Math.max(1, s.income ?? 0, s.expense ?? 0);
  const monthLabel = formatYearMonthJa(detail.month).replace(/^\d+年/, "");
  const previousLabel = formatYearMonthJa(addMonths(detail.month, -1)).replace(/^\d+年/, "");

  return (
    <Card
      title={`${monthLabel}のようす`}
      action={
        <StatusBadge
          status={s.isFinal ? "complete" : s.status}
          label={s.isFinal ? "そろいました" : undefined}
        />
      }
    >
      <div className={css({ display: "flex", flexDirection: "column", gap: "2" })}>
        <CompareBar label="入金" value={s.income} max={max} color="var(--series-1)" />
        <CompareBar label="支出" value={s.expense} max={max} color="var(--series-2)" />
      </div>

      {typicalExpense !== null && (
        <div
          data-testid="typical-expense"
          className={css({
            mt: "3",
            pt: "3",
            borderTop: "1px solid token(colors.border.subtle)",
            display: "flex",
            alignItems: "baseline",
            flexWrap: "wrap",
            columnGap: "3",
            rowGap: "0.5",
          })}
        >
          <span className={css({ fontSize: "sm", fontWeight: "bold", color: "text.secondary" })}>
            いつもの月の支出
          </span>
          <span className={css({ fontSize: "lg", fontWeight: "bold", lineHeight: "1.3" })}>
            <Amount value={typicalExpense} />
          </span>
          <span className={css({ fontSize: "xs", color: "text.tertiary", ml: "auto" })}>
            {s.isClosed && s.expense !== null
              ? `${monthLabel}は ${formatSignedYen(s.expense - typicalExpense)}`
              : "ほかの月の真ん中の値"}
          </span>
        </div>
      )}

      {(pace || (!isCurrentMonth && s.expense !== null && prev.expense !== null)) && (
        <p
          className={css({
            mt: "3",
            display: "flex",
            gap: "2",
            alignItems: "flex-start",
            px: "3",
            py: "2",
            borderRadius: "md",
            bg: "bg.subtle",
            fontSize: "sm",
            lineHeight: "1.6",
            color: "text.secondary",
          })}
        >
          <Sparkles
            size={16}
            aria-hidden="true"
            className={css({ flexShrink: 0, mt: "1", color: "text.brand" })}
          />
          <span>
            {isCurrentMonth && pace
              ? paceSentence(pace, previousLabel)
              : monthSentence(s.expense! - prev.expense!, previousLabel)}
          </span>
        </p>
      )}

      <div className={css({ mt: "4" })}>
        <h3
          className={css({
            fontSize: "xs",
            fontWeight: "bold",
            color: "text.tertiary",
            letterSpacing: "0.04em",
            mb: "1",
          })}
        >
          {allDone
            ? "この月の記録"
            : todo.length > 0
              ? `この月の記録・あと${todo.length}つ`
              : "この月の記録"}
        </h3>
        {allDone ? (
          <p
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "2",
              fontSize: "sm",
              fontWeight: "bold",
              color: "success.text",
              py: "2",
            })}
          >
            <PartyPopper size={18} aria-hidden="true" />
            {monthLabel}の記録はぜんぶそろいました。おつかれさまでした！
          </p>
        ) : (
          <ul className={css({ listStyle: "none" })}>
            {steps.map((step) => (
              <li key={step.key}>
                <StepRow step={step} month={detail.month} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function paceSentence(pace: SpendingPace, previousLabel: string): string {
  const until = `${pace.day}日まで`;
  if (Math.abs(pace.diff) < 1_000) return `${previousLabel}の${until}と、ほぼ同じペースです。`;
  return pace.diff < 0
    ? `${previousLabel}の${until}より ${formatYen(-pace.diff)} 少ないペースです。`
    : `${previousLabel}の${until}より ${formatYen(pace.diff)} 多いペースです。`;
}

function monthSentence(diff: number, previousLabel: string): string {
  if (Math.abs(diff) < 1_000) return `支出は${previousLabel}とほぼ同じでした。`;
  return diff < 0
    ? `支出は${previousLabel}より ${formatYen(-diff)} 少なめでした。`
    : `支出は${previousLabel}より ${formatYen(diff)} 多めでした。`;
}

const promptIcons: Record<TalkPromptKind, LucideIcon> = {
  "assets-up": Sprout,
  "assets-down": PiggyBank,
  more: TrendingUp,
  less: TrendingDown,
  special: Sparkles,
  memo: NotebookPen,
};

/** ふたりで話すきっかけ。数字の変化を、責めない問いかけとして出す */
export function TalkPrompts({
  detail,
  assetTrend,
  showEmpty,
}: {
  detail: MonthDetailDto;
  assetTrend: AssetTrendDto | null;
  /** きっかけが無いときも、説明つきでカードを出す（ふりかえり画面用） */
  showEmpty?: boolean;
}) {
  const prompts = buildTalkPrompts(detail, assetTrend);
  if (prompts.length === 0 && !showEmpty) return null;
  return (
    <Card
      title={
        <span className={css({ display: "inline-flex", alignItems: "center", gap: "2" })}>
          <MessagesSquare size={18} aria-hidden="true" className={css({ color: "text.accent" })} />
          ふたりで話すきっかけ
        </span>
      }
      className={cx("no-print", css({ bg: "bg.accent.subtle" }))}
    >
      {prompts.length === 0 ? (
        <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8" })}>
          カテゴリ別の支出や月末の残高がそろうと、先月との違いから話のきっかけをお届けします。
        </p>
      ) : (
        <ul
          className={css({ listStyle: "none", display: "flex", flexDirection: "column", gap: "3" })}
        >
          {prompts.map((prompt) => {
            const Icon = promptIcons[prompt.kind];
            return (
              <li key={prompt.key} className={css({ display: "flex", gap: "3" })}>
                <span
                  aria-hidden="true"
                  className={css({
                    flexShrink: 0,
                    w: "36px",
                    h: "36px",
                    borderRadius: "full",
                    bg: "bg.surface",
                    color: "text.accent",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  })}
                >
                  <Icon size={18} />
                </span>
                <div className={css({ minW: "0" })}>
                  <p
                    className={css({
                      fontSize: "sm",
                      fontWeight: "bold",
                      fontVariantNumeric: "tabular-nums",
                      lineHeight: "1.5",
                    })}
                  >
                    {prompt.title}
                  </p>
                  <p
                    className={css({
                      fontSize: "sm",
                      color: "text.secondary",
                      lineHeight: "1.7",
                      mt: "0.5",
                    })}
                  >
                    {prompt.body}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** ホームのメモ。読むのが主で、その場で書き足せる */
export function HomeMemo({ detail }: { detail: MonthDetailDto }) {
  const [editing, setEditing] = useState(false);
  const monthLabel = formatYearMonthJa(detail.month);
  return (
    <Card
      title={`${monthLabel}のメモ`}
      action={
        detail.memo && !editing ? (
          <button type="button" className={chipButton} onClick={() => setEditing(true)}>
            <PenLine size={14} aria-hidden="true" />
            書き足す
          </button>
        ) : undefined
      }
    >
      {editing ? (
        <MemoForm
          detail={detail}
          focusOnMount
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : detail.memo ? (
        <>
          <p
            className={css({ whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: "1.8" })}
            data-testid="home-memo"
          >
            {detail.memo.body}
          </p>
          {detail.memo.updatedByName && (
            <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "2" })}>
              {detail.memo.updatedByName}・{formatRelativeDay(detail.memo.updatedAt, detail.today)}
            </p>
          )}
        </>
      ) : (
        <div
          className={css({
            display: "flex",
            alignItems: "center",
            gap: "3",
            flexWrap: "wrap",
          })}
        >
          <p
            className={css({
              flex: "1 1 200px",
              fontSize: "sm",
              color: "text.secondary",
              lineHeight: "1.7",
            })}
          >
            大きな買い物やうれしかったことを、ひとこと残しておけます。
          </p>
          <button type="button" className={chipButtonTonal} onClick={() => setEditing(true)}>
            <NotebookPen size={16} aria-hidden="true" />
            メモを書く
          </button>
        </div>
      )}
    </Card>
  );
}

/** 最近の更新（だれが・なにを）。相手が入れてくれたことに気づける */
export function RecentActivity({
  detail,
  assets,
}: {
  detail: MonthDetailDto;
  assets: AssetOverviewDto;
}) {
  const items = recentActivity(detail, assets);
  if (items.length === 0) return null;
  return (
    <Card title="最近の記録">
      <ul
        className={css({ listStyle: "none", display: "flex", flexDirection: "column", gap: "2.5" })}
      >
        {items.map((item) => (
          <li key={item.key} className={css({ display: "flex", alignItems: "center", gap: "3" })}>
            <span
              aria-hidden="true"
              className={css({
                flexShrink: 0,
                w: "32px",
                h: "32px",
                borderRadius: "full",
                bg: "bg.primary.subtle",
                color: "text.brand",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "sm",
                fontWeight: "bold",
              })}
            >
              {(item.who ?? "？").slice(0, 1)}
            </span>
            <span className={css({ flex: "1", minW: "0", fontSize: "sm", lineHeight: "1.5" })}>
              <strong>{item.who ?? "だれか"}</strong>
              <span className={css({ color: "text.secondary" })}> が {item.what} を記録</span>
            </span>
            <span className={css({ fontSize: "xs", color: "text.tertiary", whiteSpace: "nowrap" })}>
              {formatRelativeDay(item.at, detail.today)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** はじめて開いたとき（まだ何も記録が無いとき）の案内 */
export function Welcome({ name }: { name: string }) {
  return (
    <Card className={css({ bg: "bg.primary.subtle" })}>
      <h2 className={css({ fontSize: "lg", fontWeight: "bold", lineHeight: "1.5" })}>
        ようこそ、{name}さん
      </h2>
      <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8", mt: "1.5" })}>
        miruka
        は、ふたりの共通のお金を「一緒に眺める」ための場所です。細かい家計簿はいまのアプリのままで大丈夫。ここには合計だけを写します。
      </p>
      <ol
        className={css({
          mt: "3",
          display: "flex",
          flexDirection: "column",
          gap: "1.5",
          fontSize: "sm",
          lineHeight: "1.6",
          counterReset: "step",
          listStyle: "none",
          "& > li": {
            display: "flex",
            gap: "2",
            alignItems: "baseline",
            counterIncrement: "step",
            _before: {
              content: "counter(step)",
              flexShrink: 0,
              w: "22px",
              h: "22px",
              borderRadius: "full",
              bg: "bg.primary",
              color: "text.onPrimary",
              fontSize: "xs",
              fontWeight: "bold",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            },
          },
        })}
      >
        <li>きょうの支出を1つ入れてみる（すぐ下から）</li>
        <li>共通口座の残高を2つ記録する</li>
        <li>月が終わったら、カテゴリ別の合計と入金を写す</li>
      </ol>
    </Card>
  );
}
