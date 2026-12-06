import type {
  AssetOverviewDto,
  AssetTrendDto,
  CategoryBreakdownItemDto,
  DailyExpenseDto,
  MonthDetailDto,
  MonthEndBalanceDto,
  MonthSummaryDto,
} from "@contracts/household-public";

import { formatDateShort, formatYen } from "./format";

/** あいさつ（日本時間の時刻で切り替える） */
export function greeting(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      hour: "numeric",
      hourCycle: "h23",
    }).format(now),
  );
  if (hour >= 4 && hour < 11) return "おはようございます";
  if (hour >= 11 && hour < 18) return "こんにちは";
  return "こんばんは";
}

const MIN_PACE_DAY = 7;

export interface SpendingPace {
  /** 今月、入力がある最後の日（1〜31） */
  readonly day: number;
  readonly current: number;
  /** 前月の同じ日までの合計 */
  readonly previous: number;
  readonly diff: number;
}

/**
 * 今月の支出のペース。前月の「同じ日まで」と比べる。
 * 前月の同じ期間に未入力の日があると比べられないので null を返す。
 */
export function spendingPace(
  dailyExpenses: readonly DailyExpenseDto[],
  previousDailyExpenses: readonly DailyExpenseDto[],
): SpendingPace | null {
  if (dailyExpenses.length === 0) return null;
  const day = Math.max(...dailyExpenses.map((d) => Number(d.date.slice(8))));
  // 月初は家賃などの引き落とし日のずれで大きく振れるので、1週間たつまでは比べない
  if (day < MIN_PACE_DAY) return null;
  const previous = previousDailyExpenses.filter((d) => Number(d.date.slice(8)) <= day);
  if (previous.length === 0) return null;
  const previousDays = new Set(previous.map((d) => Number(d.date.slice(8))));
  const previousLastDay = Math.max(...previousDailyExpenses.map((d) => Number(d.date.slice(8))));
  for (let d = 1; d <= Math.min(day, previousLastDay); d += 1) {
    if (!previousDays.has(d)) return null;
  }
  const current = dailyExpenses.reduce((total, d) => total + d.amount, 0);
  const previousTotal = previous.reduce((total, d) => total + d.amount, 0);
  return { day, current, previous: previousTotal, diff: current - previousTotal };
}

export type RecordStepKey = "daily" | "category" | "income" | "balance" | "difference";

export interface RecordStep {
  readonly key: RecordStepKey;
  readonly label: string;
  /** 進み具合や次にすること */
  readonly detail: string;
  readonly done: boolean;
  /** いまはまだ揃わなくてよい（月が終わってから入力するもの） */
  readonly later: boolean;
}

/**
 * その月の記録がどこまで揃っているか。
 * 「未入力」を並べて責めるのではなく、次に何をすればよいかを1行ずつ示す。
 */
export function buildRecordSteps(
  summary: MonthSummaryDto,
  monthEnd: MonthEndBalanceDto | undefined,
): RecordStep[] {
  const dailyLeft = summary.dailyExpectedDays - summary.dailyEnteredDays;
  const categoryLeft = summary.categoryExpectedCount - summary.categoryEnteredCount;
  const steps: RecordStep[] = [
    {
      key: "daily",
      label: "日別の支出",
      detail:
        summary.dailyExpectedDays === 0
          ? "まだ入力できる日がありません"
          : dailyLeft <= 0
            ? `${summary.dailyEnteredDays}日分そろいました`
            : summary.isClosed
              ? `あと${dailyLeft}日分`
              : `${summary.dailyEnteredDays}/${summary.dailyExpectedDays}日・あと${dailyLeft}日分`,
      done: summary.dailyExpectedDays > 0 && dailyLeft <= 0,
      later: false,
    },
    {
      key: "category",
      label: "カテゴリ別の支出",
      detail:
        categoryLeft <= 0 && summary.categoryExpectedCount > 0
          ? `${summary.categoryEnteredCount}カテゴリそろいました`
          : summary.isClosed
            ? `あと${categoryLeft}カテゴリ`
            : summary.categoryEnteredCount === 0
              ? "月が終わってからまとめてで大丈夫"
              : `${summary.categoryEnteredCount}/${summary.categoryExpectedCount}カテゴリ`,
      done: summary.categoryExpectedCount > 0 && categoryLeft <= 0,
      later: !summary.isClosed,
    },
    {
      key: "income",
      label: "入金（共通口座に入ったお金）",
      detail: summary.income === null ? "入金の合計を1つ入れるだけ" : formatYen(summary.income),
      done: summary.income !== null,
      later: false,
    },
    {
      key: "balance",
      label: "月末の残高",
      detail:
        monthEnd?.total !== null && monthEnd?.total !== undefined
          ? formatYen(monthEnd.total)
          : summary.isClosed
            ? "2つの口座の月末残高を記録"
            : "月末になったら記録",
      done: monthEnd?.total !== null && monthEnd?.total !== undefined,
      later: !summary.isClosed,
    },
  ];
  if (summary.difference !== null && summary.difference !== 0 && summary.isClosed) {
    steps.push({
      key: "difference",
      label: "日別とカテゴリ別の合計",
      detail: `${formatYen(Math.abs(summary.difference))}のずれがあります`,
      done: false,
      later: false,
    });
  }
  return steps;
}

export type TalkPromptKind = "assets-up" | "assets-down" | "more" | "less" | "special" | "memo";

export interface TalkPrompt {
  readonly key: string;
  readonly kind: TalkPromptKind;
  readonly title: string;
  readonly body: string;
}

const MIN_DIFF = 3_000;
const SPECIAL_AMOUNT = 30_000;

function diffOf(item: CategoryBreakdownItemDto): number | null {
  return item.amount !== null && item.previousAmount !== null
    ? item.amount - item.previousAmount
    : null;
}

/**
 * ふたりで話すきっかけ。数字の変化を「誰のせいか」ではなく「何があったか」を話す問いにする。
 * 多くても3つまで（読むだけで終わる量にする）。
 */
export function buildTalkPrompts(
  detail: Pick<MonthDetailDto, "breakdown" | "memo" | "summary">,
  assetTrend: AssetTrendDto | null,
): TalkPrompt[] {
  const prompts: TalkPrompt[] = [];

  // 共通資産は単月ではなく半年（無ければ1年）の流れで話す。
  // 単月の増減はカードの引き落とし時期で振れるので、意味づけをしない
  const assets = assetTrend?.halfYear
    ? { span: "この半年", change: assetTrend.halfYear.change }
    : assetTrend?.year
      ? { span: "この1年", change: assetTrend.year.change }
      : null;

  if (assets && assets.change !== 0) {
    prompts.push(
      assets.change > 0
        ? {
            key: "assets",
            kind: "assets-up",
            title: `共通資産は${assets.span}で ${formatYen(assets.change)} 増えました`,
            body: "ふたりの積み重ねです。次に叶えたいことを話してみませんか。",
          }
        : {
            key: "assets",
            kind: "assets-down",
            title: `共通資産は${assets.span}で ${formatYen(-assets.change)} 減りました`,
            body: "大きな出費が重なった時期かもしれません。これからの見通しを一緒に確認しておくと安心です。",
          },
    );
  }

  // 前月に無かった大きな出費（旅行・家具など）
  const special = detail.breakdown
    .filter((b) => b.amount !== null && b.amount >= SPECIAL_AMOUNT && (b.previousAmount ?? 0) === 0)
    .toSorted((a, b) => (b.amount ?? 0) - (a.amount ?? 0))[0];
  if (special) {
    prompts.push({
      key: `special-${special.categoryId}`,
      kind: "special",
      title: `${special.name}に ${formatYen(special.amount ?? 0)}`,
      body: "この月ならではの出費です。どうだったか、ひとこと振り返ってみませんか。",
    });
  }

  const withDiff = detail.breakdown
    .filter((b) => b.categoryId !== special?.categoryId)
    .map((b) => ({ item: b, diff: diffOf(b) }))
    .filter((x): x is { item: CategoryBreakdownItemDto; diff: number } => x.diff !== null);

  const more = withDiff
    .filter((x) => x.diff >= MIN_DIFF && (x.item.previousAmount ?? 0) > 0)
    .toSorted((a, b) => b.diff - a.diff)[0];
  if (more) {
    prompts.push({
      key: `more-${more.item.categoryId}`,
      kind: "more",
      title: `${more.item.name}が先月より ${formatYen(more.diff)} 多め`,
      body: "何かいつもと違うことがあった月でしょうか。良い使いみちなら、それで十分です。",
    });
  }

  const less = withDiff
    .filter((x) => x.diff <= -MIN_DIFF && (x.item.amount ?? 0) > 0)
    .toSorted((a, b) => a.diff - b.diff)[0];
  if (less) {
    prompts.push({
      key: `less-${less.item.categoryId}`,
      kind: "less",
      title: `${less.item.name}が先月より ${formatYen(-less.diff)} 少なめ`,
      body: "うまくいった工夫があれば、来月も続けられそうです。",
    });
  }

  if (prompts.length > 0 && detail.memo === null && detail.summary.isClosed) {
    prompts.push({
      key: "memo",
      kind: "memo",
      title: "この月のできごとをメモに残しませんか",
      body: "あとで見返したとき、数字の理由がすぐ思い出せます。",
    });
  }

  return prompts.slice(0, 3);
}

export interface ActivityItem {
  readonly key: string;
  readonly who: string | null;
  readonly what: string;
  readonly at: string;
}

/** 分単位に丸めて、同じ人が同じタイミングで保存したものを1件にまとめる */
function groupKey(name: string | null, at: string) {
  return `${name ?? ""}@${at.slice(0, 16)}`;
}

/**
 * 最近の更新（だれが・なにを）。相手が入力してくれたことに気づけるようにする。
 * 一括保存は「日別の支出 5日分」のようにまとめる。
 */
export function recentActivity(
  detail: Pick<MonthDetailDto, "dailyExpenses" | "categoryExpenses" | "income" | "memo">,
  assets: Pick<AssetOverviewDto, "history">,
  limit = 4,
): ActivityItem[] {
  const items: ActivityItem[] = [];

  const daily = new Map<string, DailyExpenseDto[]>();
  for (const d of detail.dailyExpenses) {
    const key = groupKey(d.updatedByName, d.updatedAt);
    daily.set(key, [...(daily.get(key) ?? []), d]);
  }
  for (const [key, group] of daily) {
    const first = group[0]!;
    items.push({
      key: `daily-${key}`,
      who: first.updatedByName,
      what:
        group.length === 1
          ? `${formatDateShort(first.date)}の支出`
          : `日別の支出 ${group.length}日分`,
      at: first.updatedAt,
    });
  }

  const categories = new Map<string, { name: string | null; at: string; count: number }>();
  for (const c of detail.categoryExpenses) {
    const key = groupKey(c.updatedByName, c.updatedAt);
    const current = categories.get(key);
    categories.set(key, {
      name: c.updatedByName,
      at: c.updatedAt,
      count: (current?.count ?? 0) + 1,
    });
  }
  for (const [key, group] of categories) {
    items.push({
      key: `category-${key}`,
      who: group.name,
      what: `カテゴリ別の支出 ${group.count}件`,
      at: group.at,
    });
  }

  if (detail.income) {
    items.push({
      key: "income",
      who: detail.income.updatedByName,
      what: "入金",
      at: detail.income.updatedAt,
    });
  }
  if (detail.memo) {
    items.push({
      key: "memo",
      who: detail.memo.updatedByName,
      what: "メモ",
      at: detail.memo.updatedAt,
    });
  }

  const balances = new Map<string, { name: string | null; at: string; date: string }>();
  for (const h of assets.history.slice(0, 20)) {
    const key = `${groupKey(h.updatedByName, h.updatedAt)}#${h.date}`;
    if (!balances.has(key))
      balances.set(key, { name: h.updatedByName, at: h.updatedAt, date: h.date });
  }
  for (const [key, group] of balances) {
    items.push({
      key: `balance-${key}`,
      who: group.name,
      what: `${formatDateShort(group.date)}の残高`,
      at: group.at,
    });
  }

  return items.toSorted((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, limit);
}

/** ISO 日時 → 「きょう 14:05」「きのう」「12/1」（日本時間） */
export function formatRelativeDay(iso: string, today: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(date);
  if (day === today) {
    const time = new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
    return `きょう ${time}`;
  }
  const diffDays = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000,
  );
  if (diffDays === 1) return "きのう";
  const [, m, d] = day.split("-").map(Number);
  return `${m}/${d}`;
}
