import {
  HouseholdCommandType,
  formatYearMonthJa,
  lastDayOfMonth,
  type AccountDto,
  type AssetOverviewDto,
  type MonthEndBalanceDto,
} from "@contracts/household-public";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Pencil, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { ChartFrame } from "~/public/components/charts/chart-frame";
import { LineChart } from "~/public/components/charts/line-chart";
import { useConfirm } from "~/public/components/ui/confirm";
import { Amount, Card, Pill } from "~/public/components/ui/household";
import { IconButton, primaryButton, secondaryButton } from "~/public/components/ui/primitives";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import {
  amountToInput,
  formatDateShort,
  formatMonthAxis,
  formatMonthDay,
  formatSignedYen,
  formatYen,
} from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

import { AmountField } from "./amount-field";
import { useAmountDrafts } from "./use-amount-drafts";

const dateInput = css({
  minH: "44px",
  px: "3",
  border: "1px solid",
  borderColor: "border.default",
  borderRadius: "md",
  fontSize: "16px",
  bg: "bg.raised",
  color: "text.primary",
  _focus: {
    outline: "none",
    borderColor: "border.focus",
    boxShadow: "0 0 0 3px token(colors.bg.primary.muted)",
  },
});

function accountName(accounts: readonly AccountDto[], id: string) {
  return accounts.find((a) => a.id === id)?.name ?? id;
}

function kindLabel(account: AccountDto) {
  return account.kind === "main" ? "メイン口座" : "貯蓄用口座";
}

/** 現在の共通資産（各口座の最新の記録）。選択月の月末残高とは別に表示する。アプリの顔になるカード */
export function AssetHero({
  assets,
  linkToAssets,
}: {
  assets: AssetOverviewDto;
  linkToAssets?: boolean;
}) {
  const { latest, accounts } = assets;
  const missing = latest.missingAccountIds.map((id) => accountName(accounts, id));
  const nothingYet = latest.records.every((r) => r.record === null);
  const change = assets.changeFromPreviousMonthEnd;
  // 貯蓄の状況は、単月ではなく1年（無ければ半年）の動きで見せる
  const trend = assets.trend;
  const longTerm = trend?.year
    ? { span: "1年", ...trend.year }
    : trend?.halfYear
      ? { span: "半年", ...trend.halfYear }
      : null;
  const soft = css({ color: "rgba(255, 255, 255, 0.78)" });
  return (
    <section
      aria-labelledby="asset-hero-title"
      className={css({
        position: "relative",
        overflow: "hidden",
        borderRadius: "xl",
        p: { base: "5", md: "6" },
        bg: "bg.hero",
        color: "white",
        boxShadow: "0 8px 24px -12px rgba(16, 85, 55, 0.55)",
        "@media print": { bg: "white", color: "black", boxShadow: "none" },
      })}
    >
      {/* ロゴと同じ「重なる2つの円」を背景にうっすら置く */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 120"
        className={css({
          position: "absolute",
          right: "-30px",
          top: "-24px",
          w: "240px",
          opacity: 0.12,
          pointerEvents: "none",
        })}
      >
        <circle cx="70" cy="60" r="56" fill="#a8e6c4" />
        <circle cx="130" cy="60" r="56" fill="#ffd060" />
      </svg>
      <div className={css({ position: "relative" })}>
        <div className={css({ display: "flex", alignItems: "center", gap: "2" })}>
          <h2
            id="asset-hero-title"
            className={cx(soft, css({ fontSize: "sm", fontWeight: "bold", flex: "1" }))}
          >
            いまの共通資産合計
          </h2>
          {linkToAssets && !nothingYet && (
            <Link
              to="/assets"
              className={cx(
                "no-print",
                css({
                  fontSize: "xs",
                  fontWeight: "bold",
                  display: "inline-flex",
                  alignItems: "center",
                  minH: "36px",
                  pl: "3",
                  pr: "2",
                  borderRadius: "full",
                  bg: "rgba(255, 255, 255, 0.14)",
                  color: "white",
                  textDecoration: "none",
                  _hover: { bg: "rgba(255, 255, 255, 0.22)", color: "white" },
                }),
              )}
            >
              くわしく
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>

        {nothingYet ? (
          <div className={css({ mt: "3" })}>
            <p
              data-testid="asset-total"
              className={css({ fontSize: "xl", fontWeight: "bold", lineHeight: "1.5" })}
            >
              ふたりの現在地を、ここに。
            </p>
            <p className={cx(soft, css({ fontSize: "sm", mt: "1.5", lineHeight: "1.8" }))}>
              銀行アプリに出ている残高を2つ写すだけで、共通資産の合計と増え方が見えるようになります。
            </p>
            {linkToAssets && (
              <Link
                to="/assets"
                hash="record"
                className={cx(
                  "no-print",
                  css({
                    mt: "4",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "1",
                    minH: "48px",
                    px: "5",
                    borderRadius: "md",
                    bg: "white",
                    color: "primary.800",
                    fontWeight: "bold",
                    textDecoration: "none",
                    _hover: { bg: "primary.50", color: "primary.800" },
                    _active: { transform: "scale(0.97)" },
                  }),
                )}
              >
                残高を記録する
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <>
            <div
              data-testid="asset-total"
              className={css({
                fontSize: { base: "2.5rem", md: "3rem" },
                fontWeight: "bold",
                letterSpacing: "-0.02em",
                lineHeight: "1.2",
                mt: "1",
                fontVariantNumeric: "tabular-nums",
              })}
            >
              {latest.total === null ? (
                <span className={css({ fontSize: "2xl" })}>あと1口座で合計が出ます</span>
              ) : (
                <>
                  {formatYen(latest.total).replace("円", "")}
                  <span className={css({ fontSize: "0.5em", ml: "1", fontWeight: "bold" })}>
                    円
                  </span>
                </>
              )}
            </div>
            {change !== null && (
              <div
                className={css({
                  mt: "2",
                  display: "inline-flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "1.5",
                  px: "3",
                  py: "1",
                  borderRadius: "full",
                  bg: "rgba(255, 255, 255, 0.14)",
                  fontSize: "sm",
                })}
              >
                {change >= 0 ? (
                  <TrendingUp size={16} aria-hidden="true" />
                ) : (
                  <TrendingDown size={16} aria-hidden="true" />
                )}
                <span>
                  先月末（{formatMonthDay(lastDayOfMonth(assets.previousMonthEnd.month))}）から
                </span>
                <strong className={css({ fontVariantNumeric: "tabular-nums" })}>
                  {formatSignedYen(change)}
                </strong>
              </div>
            )}
            {trend && longTerm && (
              <p
                data-testid="asset-trend"
                className={cx(
                  soft,
                  css({
                    mt: "2",
                    fontSize: "sm",
                    lineHeight: "1.7",
                    fontVariantNumeric: "tabular-nums",
                  }),
                )}
              >
                {formatYearMonthJa(trend.endMonth)}末までの{longTerm.span}で{" "}
                <strong className={css({ color: "white" })}>
                  {formatSignedYen(longTerm.change)}
                </strong>
                （1か月あたり {formatSignedYen(longTerm.changePerMonth)}）
              </p>
            )}
            <ul
              className={css({
                listStyle: "none",
                display: "grid",
                gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" },
                gap: "2",
                mt: "4",
              })}
            >
              {latest.records.map(({ accountId, record }) => {
                const account = accounts.find((a) => a.id === accountId)!;
                return (
                  <li
                    key={accountId}
                    className={css({
                      bg: "rgba(255, 255, 255, 0.1)",
                      borderRadius: "md",
                      px: "3",
                      py: "2.5",
                      minW: "0",
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) auto",
                      alignItems: "center",
                      columnGap: "3",
                    })}
                  >
                    <div className={css({ minW: "0" })}>
                      <div
                        className={css({
                          fontSize: "sm",
                          fontWeight: "bold",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        })}
                      >
                        {account.name}
                      </div>
                      <div className={cx(soft, css({ fontSize: "xs", whiteSpace: "nowrap" }))}>
                        {record ? `${formatDateShort(record.date)}時点` : kindLabel(account)}
                      </div>
                    </div>
                    <div
                      className={css({
                        fontSize: "lg",
                        fontWeight: "bold",
                        fontVariantNumeric: "tabular-nums",
                        whiteSpace: "nowrap",
                      })}
                    >
                      {record ? (
                        formatYen(record.amount)
                      ) : (
                        <span className={cx(soft, css({ fontSize: "sm" }))}>まだ記録なし</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {missing.length > 0 && (
              <p className={cx(soft, css({ mt: "3", fontSize: "xs", lineHeight: "1.7" }))}>
                {missing.join("・")}の残高を記録すると、合計が表示されます。
              </p>
            )}
            {latest.datesDiffer && latest.total !== null && (
              <p className={cx(soft, css({ mt: "3", fontSize: "xs", lineHeight: "1.7" }))}>
                記録した日が口座ごとに違うため、合計はそれぞれの最新の残高を足したものです。
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** 残高の記録。同じ日付の2口座分をまとめて登録・修正する */
export function BalanceForm({
  assets,
  shortcutDates,
  date,
  onDateChange,
}: {
  assets: AssetOverviewDto;
  /** ワンタップで選べる記録日（きょう・月末） */
  shortcutDates: readonly string[];
  date: string;
  onDateChange: (date: string) => void;
}) {
  const command = useHouseholdCommand();
  const confirm = useConfirm();
  const records = useMemo(
    () =>
      new Map(
        assets.history
          .filter((h) => h.date === date)
          .map((h) => [h.accountId, { value: h.amount, version: h.version }]),
      ),
    [assets.history, date],
  );
  const serverOf = useCallback(
    (id: string) => records.get(id) ?? { value: null, version: null },
    [records],
  );
  const drafts = useAmountDrafts(serverOf);
  useUnsavedGuard(drafts.dirty);
  const hasErrors = Object.keys(drafts.errors).length > 0;
  const future = date > assets.today;
  const isMonthEnd = date === lastDayOfMonth(date.slice(0, 7));
  const shortcuts = shortcutDates.map((d) => ({
    date: d,
    label:
      d === assets.today
        ? "きょう"
        : `${Number(d.slice(5, 7))}月末（${Number(d.slice(5, 7))}/${Number(d.slice(8))}）`,
  }));

  const changeDate = async (next: string) => {
    if (
      drafts.dirty &&
      !(await confirm({
        title: "日付を変えますか？",
        description: "入力中の残高は保存されません。",
        confirmLabel: "日付を変える",
        cancelLabel: "入力に戻る",
        destructive: true,
      }))
    )
      return;
    drafts.reset();
    onDateChange(next);
  };

  const save = async () => {
    const deletions = drafts.changes.filter((c) => c.amount === null).length;
    if (
      deletions > 0 &&
      !(await confirm({
        title: `${formatDateShort(date)}の残高を${deletions}件削除しますか？`,
        description: "空欄にした口座の記録を消します。",
        confirmLabel: "削除する",
        destructive: true,
      }))
    )
      return;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveAccountBalances,
        entries: drafts.changes.map((c) => ({
          accountId: c.key,
          date,
          amount: c.amount,
          expectedVersion: c.expectedVersion,
        })),
      },
      { onSuccess: () => drafts.reset() },
    );
  };

  return (
    <Card title="残高を記録">
      <div className={css({ display: "flex", flexDirection: "column", gap: "3" })}>
        <div>
          <div className={css({ fontSize: "sm", fontWeight: "bold", mb: "1.5" })} id="balance-when">
            いつの残高？
          </div>
          <div
            role="group"
            aria-labelledby="balance-when"
            className={css({ display: "flex", gap: "2", flexWrap: "wrap", alignItems: "center" })}
          >
            {shortcuts.map((shortcut) => (
              <button
                key={shortcut.date}
                type="button"
                aria-pressed={date === shortcut.date}
                className={css({
                  minH: "44px",
                  px: "4",
                  borderRadius: "full",
                  borderWidth: "1px",
                  borderStyle: "solid",
                  borderColor: "border.default",
                  bg: "bg.raised",
                  color: "text.secondary",
                  fontSize: "sm",
                  fontWeight: "bold",
                  cursor: "pointer",
                  transitionProperty: "background-color, border-color, color, transform",
                  transitionDuration: "fast",
                  _active: { transform: "scale(0.97)" },
                  "&[aria-pressed=true]": {
                    bg: "bg.primary.subtle",
                    borderColor: "border.primary",
                    color: "text.brand",
                  },
                })}
                onClick={() => date !== shortcut.date && void changeDate(shortcut.date)}
              >
                {shortcut.label}
              </button>
            ))}
            <span className={css({ display: "inline-flex", alignItems: "center", gap: "2" })}>
              <label
                htmlFor="balance-date"
                className={css({ fontSize: "xs", color: "text.tertiary", whiteSpace: "nowrap" })}
              >
                記録日
              </label>
              <input
                id="balance-date"
                type="date"
                value={date}
                max={assets.today}
                onChange={(event) => event.target.value && void changeDate(event.target.value)}
                className={dateInput}
              />
            </span>
          </div>
          {future && (
            <div className={css({ fontSize: "xs", color: "error.text", mt: "1" })}>
              未来の日付の残高は記録できません
            </div>
          )}
          <p
            className={css({
              fontSize: "xs",
              color: "text.tertiary",
              mt: "1.5",
              lineHeight: "1.7",
            })}
          >
            {isMonthEnd
              ? `${formatMonthDay(date)}は月末なので、${formatYearMonthJa(date.slice(0, 7))}の月末残高として推移グラフに載ります。`
              : "月末の日付で記録すると、その月の月末残高として推移グラフに載ります。"}
            {records.size > 0 && " この日はすでに記録があるので、上書きして直せます。"}
          </p>
        </div>
        {assets.accounts.map((account, index) => {
          const id = `balance-${account.id}`;
          const error = drafts.errors[account.id];
          return (
            <div key={account.id}>
              <label
                htmlFor={id}
                className={css({ fontSize: "sm", fontWeight: "bold", display: "block", mb: "1" })}
              >
                {account.name}
                <span
                  className={css({
                    fontWeight: "normal",
                    color: "text.tertiary",
                    ml: "1.5",
                    fontSize: "xs",
                  })}
                >
                  {kindLabel(account)}
                </span>
              </label>
              <AmountField
                id={id}
                index={index}
                group="balance"
                value={drafts.textOf(account.id, amountToInput)}
                onChange={(text) => drafts.setText(account.id, text)}
                invalid={!!error}
                changed={account.id in drafts.drafts}
                disabled={future}
                describedBy={error ? `${id}-error` : undefined}
                placeholder="残高"
                enterKeyHint={index === assets.accounts.length - 1 ? "done" : "next"}
                onEnterAtEnd={() => void save()}
              />
              {error && (
                <div
                  id={`${id}-error`}
                  className={css({ fontSize: "xs", color: "error.text", mt: "0.5" })}
                >
                  {error}
                </div>
              )}
            </div>
          );
        })}
        <div className={css({ display: "flex", gap: "2", justifyContent: "flex-end" })}>
          {drafts.dirty && (
            <button
              type="button"
              className={cx(secondaryButton, css({ minH: "44px" }))}
              onClick={drafts.reset}
            >
              取り消す
            </button>
          )}
          <button
            type="button"
            className={cx(primaryButton, css({ minH: "44px" }))}
            disabled={
              !drafts.dirty ||
              hasErrors ||
              future ||
              drafts.changes.length === 0 ||
              command.isPending
            }
            onClick={() => void save()}
          >
            {command.isPending ? "保存中…" : "保存"}
          </button>
        </div>
      </div>
    </Card>
  );
}

/** 月末残高の表。月末日の記録が無い口座は「未登録」 */
export function MonthEndTable({ assets }: { assets: AssetOverviewDto }) {
  // 記録が始まる前の月は並べない（「未登録」だらけの表にしない）
  const firstRecorded = assets.monthEnds.findIndex((m) =>
    m.balances.some((b) => b.amount !== null),
  );
  const rows =
    firstRecorded === -1
      ? []
      : assets.monthEnds
          .slice(firstRecorded)
          .filter((m, i, all) => i < all.length - 1 || m.balances.some((b) => b.amount !== null))
          .toReversed();
  if (rows.length === 0) {
    return (
      <Card title="月末残高">
        <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8" })}>
          月末の日付で残高を記録すると、ここに月ごとの残高と増減が並びます。
        </p>
      </Card>
    );
  }
  return (
    <Card title="月末残高">
      <div className={css({ overflowX: "auto" })}>
        <table
          className={css({
            w: "100%",
            borderCollapse: "collapse",
            fontSize: "sm",
            fontVariantNumeric: "tabular-nums",
            "& th, & td": {
              py: "2",
              px: "2",
              textAlign: "right",
              whiteSpace: "nowrap",
              borderBottom: "1px solid token(colors.border.subtle)",
            },
            "& th:first-child, & td:first-child": { textAlign: "left", pl: "0" },
            "& thead th": { fontSize: "xs", color: "text.tertiary" },
          })}
        >
          <thead>
            <tr>
              <th scope="col">月末</th>
              <th scope="col">合計</th>
              <th scope="col">前月末比</th>
              {assets.accounts.map((a) => (
                <th key={a.id} scope="col">
                  {kindLabel(a)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month}>
                <th scope="row" className={css({ fontWeight: "normal" })}>
                  {row.month.replace("-", "/")}
                </th>
                <td className={css({ fontWeight: "bold" })}>
                  <Amount value={row.total} emptyLabel="—" />
                </td>
                <td>
                  {row.change === null ? (
                    <span className={css({ color: "text.tertiary" })}>—</span>
                  ) : (
                    <Amount
                      value={row.change}
                      signed
                      className={row.change > 0 ? css({ color: "success.text" }) : undefined}
                    />
                  )}
                </td>
                {row.balances.map((b) => (
                  <td key={b.accountId} className={css({ color: "text.secondary" })}>
                    <Amount value={b.amount} emptyLabel="—" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "2" })}>
        合計と前月末比は、2つの口座の月末残高がそろった月に表示されます。
        前月末比は、カードの引き落とし時期によって月ごとに振れます（支出は買った日、残高は引き落としの日に動くため）。貯蓄の状況は、半年〜1年の動きで見るのがおすすめです。
      </p>
    </Card>
  );
}

function monthLabels(monthEnds: readonly MonthEndBalanceDto[]) {
  return monthEnds.map((m, i) => formatMonthAxis(m.month, i === 0 || m.month.endsWith("-01")));
}

const ACCOUNT_COLORS = { main: "var(--series-1)", savings: "var(--series-3)" } as const;

/**
 * 共通資産（月末の合計）の推移。showAccounts で口座ごとの線も同じグラフに重ねる。
 * 口座別に分けると表とグラフが3つに散らばり、合計との関係が追いにくいため1枚にまとめる
 */
export function AssetTotalChart({
  assets,
  action,
  height = 200,
  showAccounts = false,
}: {
  assets: AssetOverviewDto;
  action?: React.ReactNode;
  height?: number;
  showAccounts?: boolean;
}) {
  const months = assets.monthEnds;
  const accounts = showAccounts ? assets.accounts : [];
  const accountValues = accounts.map((account) =>
    months.map((m) => m.balances.find((b) => b.accountId === account.id)?.amount ?? null),
  );
  const series = [
    {
      key: "total",
      label: "共通資産合計",
      color: "var(--series-7)",
      values: months.map((m) => m.total),
    },
    ...accounts.map((account, i) => ({
      key: account.id,
      label: kindLabel(account),
      color: ACCOUNT_COLORS[account.kind],
      values: accountValues[i]!,
    })),
  ];
  const yen = (value: number | null, empty: string) => (value === null ? empty : formatYen(value));
  return (
    <ChartFrame
      title="共通資産の推移"
      subtitle={`${formatYearMonthJa(months[0]!.month)}〜${formatYearMonthJa(months.at(-1)!.month)}・月末${showAccounts ? "の合計と口座ごとの残高" : "の合計"}`}
      action={action}
      legend={series.map((s) => ({ label: s.label, color: s.color, shape: "line" }))}
      table={{
        caption: showAccounts ? "共通資産合計と口座ごとの月末残高" : "共通資産合計の月末残高",
        columns: ["月末", "合計", ...accounts.map(kindLabel)],
        rows: months.map((m, i) => [
          formatYearMonthJa(m.month),
          yen(m.total, "—"),
          ...accountValues.map((values) => yen(values[i]!, "未登録")),
        ]),
      }}
    >
      <LineChart
        ariaLabel={
          showAccounts
            ? "共通資産合計と口座ごとの残高の推移の折れ線グラフ"
            : "共通資産合計の推移の折れ線グラフ"
        }
        height={height}
        labels={monthLabels(months)}
        titles={months.map((m) => `${formatYearMonthJa(m.month)}末`)}
        series={series}
      />
    </ChartFrame>
  );
}

/** 残高の記録の履歴（新しい順） */
export function BalanceHistory({
  assets,
  onEdit,
}: {
  assets: AssetOverviewDto;
  onEdit: (date: string) => void;
}) {
  const command = useHouseholdCommand("削除しました");
  const confirm = useConfirm();
  const [limit, setLimit] = useState(6);
  const shown = assets.history.slice(0, limit);
  return (
    <Card title="これまでの記録">
      {assets.history.length === 0 ? (
        <p className={css({ fontSize: "sm", color: "text.secondary", lineHeight: "1.8" })}>
          記録した残高がここに並びます。あとから直したり、消したりできます。
        </p>
      ) : (
        <ul className={css({ listStyle: "none" })}>
          {shown.map((record) => (
            <li
              key={`${record.accountId}-${record.date}`}
              className={css({
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) auto auto auto",
                alignItems: "center",
                gap: "1",
                py: "1.5",
                borderBottom: "1px solid token(colors.border.subtle)",
              })}
            >
              <div className={css({ minW: "0" })}>
                <div className={css({ fontSize: "sm", fontWeight: "bold" })}>
                  {formatDateShort(record.date)}
                  {record.date === lastDayOfMonth(record.date.slice(0, 7)) && (
                    <span className={css({ ml: "1.5" })}>
                      <Pill>月末</Pill>
                    </span>
                  )}
                </div>
                <div
                  className={css({
                    fontSize: "xs",
                    color: "text.tertiary",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  })}
                >
                  {accountName(assets.accounts, record.accountId)}
                  {record.updatedByName && ` ・ ${record.updatedByName}`}
                </div>
              </div>
              <div className={css({ fontSize: "sm", fontVariantNumeric: "tabular-nums", px: "1" })}>
                {formatYen(record.amount)}
              </div>
              <IconButton
                icon={Pencil}
                label={`${formatDateShort(record.date)}の残高を修正`}
                onClick={() => onEdit(record.date)}
              />
              <IconButton
                icon={Trash2}
                tone="subtle"
                label={`${formatDateShort(record.date)}の残高を削除`}
                onClick={async () => {
                  if (
                    !(await confirm({
                      title: "この残高の記録を削除しますか？",
                      description: `${formatDateShort(record.date)}・${accountName(assets.accounts, record.accountId)}・${formatYen(record.amount)}`,
                      confirmLabel: "削除する",
                      destructive: true,
                    }))
                  )
                    return;
                  command.mutate({
                    commandType: HouseholdCommandType.SaveAccountBalances,
                    entries: [
                      {
                        accountId: record.accountId,
                        date: record.date,
                        amount: null,
                        expectedVersion: record.version,
                      },
                    ],
                  });
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {assets.history.length > limit && (
        <button
          type="button"
          className={cx(secondaryButton, css({ mt: "3", w: "100%" }))}
          onClick={() => setLimit((l) => l + 20)}
        >
          さらに表示（残り{assets.history.length - limit}件）
        </button>
      )}
    </Card>
  );
}
