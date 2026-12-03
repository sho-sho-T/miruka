import {
  HouseholdCommandType,
  formatYearMonthJa,
  lastDayOfMonth,
  type AccountDto,
  type AssetOverviewDto,
  type MonthEndBalanceDto,
} from "@contracts/household-public";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { ChartFrame } from "~/public/components/charts/chart-frame";
import { LineChart } from "~/public/components/charts/line-chart";
import { Amount, Card, Notice, Pill } from "~/public/components/ui/household";
import {
  IconButton,
  primaryButton,
  secondaryButton,
  textInputStyle,
} from "~/public/components/ui/primitives";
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

function accountName(accounts: readonly AccountDto[], id: string) {
  return accounts.find((a) => a.id === id)?.name ?? id;
}

function kindLabel(account: AccountDto) {
  return account.kind === "main" ? "メイン口座" : "貯蓄用口座";
}

/** 現在の共通資産（各口座の最新の記録）。選択月の月末残高とは別に表示する */
export function AssetHero({
  assets,
  linkToAssets,
}: {
  assets: AssetOverviewDto;
  linkToAssets?: boolean;
}) {
  const { latest, accounts } = assets;
  const missing = latest.missingAccountIds.map((id) => accountName(accounts, id));
  return (
    <section
      aria-labelledby="asset-hero-title"
      className={css({
        borderRadius: "xl",
        p: { base: "5", md: "6" },
        bg: "bg.surface",
        boxShadow: "0 0 0 1px token(colors.border.subtle), 0 4px 16px -8px rgba(16, 24, 20, 0.12)",
      })}
    >
      <div className={css({ display: "flex", alignItems: "center", gap: "2" })}>
        <h2
          id="asset-hero-title"
          className={css({
            fontSize: "sm",
            fontWeight: "bold",
            color: "text.secondary",
            flex: "1",
          })}
        >
          いまの共通資産合計
          <span
            className={css({
              fontWeight: "normal",
              color: "text.tertiary",
              ml: "1.5",
              fontSize: "xs",
            })}
          >
            （各口座の最新の記録）
          </span>
        </h2>
        {linkToAssets && (
          <Link
            to="/assets"
            className={cx(
              "no-print",
              css({
                fontSize: "xs",
                fontWeight: "bold",
                display: "inline-flex",
                alignItems: "center",
                minH: "32px",
              }),
            )}
          >
            資産を見る
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div
        data-testid="asset-total"
        className={css({
          fontSize: { base: "2.25rem", md: "3rem" },
          fontWeight: "bold",
          letterSpacing: "-0.02em",
          lineHeight: "1.2",
          mt: "1",
        })}
      >
        {latest.total === null ? (
          <span className={css({ color: "text.tertiary", fontSize: "xl" })}>未登録</span>
        ) : (
          formatYen(latest.total)
        )}
      </div>
      <div
        className={css({
          mt: "1",
          fontSize: "sm",
          color: "text.secondary",
          display: "flex",
          flexWrap: "wrap",
          gap: "2",
          alignItems: "center",
        })}
      >
        {assets.changeFromPreviousMonthEnd !== null ? (
          <>
            <span>
              前月末（{formatMonthDay(lastDayOfMonth(assets.previousMonthEnd.month))}）から
            </span>
            <strong
              className={css({
                color: assets.changeFromPreviousMonthEnd < 0 ? "error.text" : "text.primary",
              })}
            >
              {formatSignedYen(assets.changeFromPreviousMonthEnd)}
            </strong>
          </>
        ) : (
          <span className={css({ color: "text.tertiary" })}>
            前月末の残高が揃っていないため、増減は表示できません
          </span>
        )}
      </div>
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" },
          gap: "3",
          mt: "4",
        })}
      >
        {latest.records.map(({ accountId, record }) => {
          const account = accounts.find((a) => a.id === accountId)!;
          return (
            <div
              key={accountId}
              className={css({ bg: "bg.subtle", borderRadius: "md", p: "3", minW: "0" })}
            >
              <div className={css({ fontSize: "xs", color: "text.tertiary", fontWeight: "bold" })}>
                {kindLabel(account)}
              </div>
              <div
                className={css({
                  fontSize: "sm",
                  color: "text.secondary",
                  overflowWrap: "anywhere",
                })}
              >
                {account.name}
              </div>
              <div className={css({ fontSize: "xl", fontWeight: "bold", mt: "1" })}>
                <Amount value={record?.amount} emptyLabel="未登録" />
              </div>
              <div className={css({ fontSize: "xs", color: "text.tertiary" })}>
                {record ? `${formatDateShort(record.date)} 時点` : "残高が記録されていません"}
              </div>
            </div>
          );
        })}
      </div>
      {missing.length > 0 && (
        <div className={css({ mt: "3" })}>
          <Notice tone="info">
            {missing.join("・")}の残高が未登録のため、合計は表示していません。
          </Notice>
        </div>
      )}
      {latest.datesDiffer && latest.total !== null && (
        <div className={css({ mt: "3" })}>
          <Notice tone="info">
            口座によって残高の記録日が異なります。合計は記録日の違う残高を足したものです。
          </Notice>
        </div>
      )}
    </section>
  );
}

/** 残高の記録。同じ日付の2口座分をまとめて登録・修正する */
export function BalanceForm({
  assets,
  defaultDate,
  date,
  onDateChange,
}: {
  assets: AssetOverviewDto;
  defaultDate: string;
  date: string;
  onDateChange: (date: string) => void;
}) {
  const command = useHouseholdCommand();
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

  const changeDate = (next: string) => {
    if (drafts.dirty && !window.confirm("入力中の残高を破棄して日付を変えますか？")) return;
    drafts.reset();
    onDateChange(next);
  };

  const save = () => {
    const deletions = drafts.changes.filter((c) => c.amount === null).length;
    if (
      deletions > 0 &&
      !window.confirm(
        `${formatDateShort(date)}の残高記録を${deletions}件削除します。よろしいですか？`,
      )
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
          <label
            htmlFor="balance-date"
            className={css({ fontSize: "sm", fontWeight: "bold", display: "block", mb: "1" })}
          >
            記録日
          </label>
          <div className={css({ display: "flex", gap: "2", flexWrap: "wrap" })}>
            <input
              id="balance-date"
              type="date"
              value={date}
              max={assets.today}
              onChange={(event) => event.target.value && changeDate(event.target.value)}
              className={cx(textInputStyle, css({ maxW: "200px", minH: "44px" }))}
            />
            {date !== defaultDate && (
              <button
                type="button"
                className={cx(secondaryButton, css({ minH: "44px", px: "3", fontSize: "sm" }))}
                onClick={() => changeDate(defaultDate)}
              >
                {defaultDate === assets.today ? "今日にする" : "月末日にする"}
              </button>
            )}
          </div>
          {future && (
            <div className={css({ fontSize: "xs", color: "error.text", mt: "1" })}>
              未来の日付の残高は記録できません
            </div>
          )}
          <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "1" })}>
            月末日（例: 12月31日）の記録が、その月の月末残高として扱われます。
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
                placeholder="未登録"
              />
              {error && (
                <div className={css({ fontSize: "xs", color: "error.text", mt: "0.5" })}>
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
            onClick={save}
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
  const rows = assets.monthEnds.toReversed();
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
              {assets.accounts.map((a) => (
                <th key={a.id} scope="col">
                  {kindLabel(a)}
                </th>
              ))}
              <th scope="col">合計</th>
              <th scope="col">前月末比</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.month}>
                <th scope="row" className={css({ fontWeight: "normal" })}>
                  {formatYearMonthJa(row.month)}
                </th>
                {row.balances.map((b) => (
                  <td key={b.accountId}>
                    <Amount value={b.amount} emptyLabel="未登録" />
                  </td>
                ))}
                <td className={css({ fontWeight: "bold" })}>
                  <Amount value={row.total} emptyLabel="—" />
                </td>
                <td>
                  {row.change === null ? (
                    <span className={css({ color: "text.tertiary" })}>—</span>
                  ) : (
                    <Amount value={row.change} signed />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={css({ fontSize: "xs", color: "text.tertiary", mt: "2" })}>
        合計と前月末比は、必要な月末残高がすべて登録されている月だけ表示します。
      </p>
    </Card>
  );
}

function monthLabels(monthEnds: readonly MonthEndBalanceDto[]) {
  return monthEnds.map((m, i) => formatMonthAxis(m.month, i === 0 || m.month.endsWith("-01")));
}

export function AssetTotalChart({
  assets,
  action,
  height = 200,
}: {
  assets: AssetOverviewDto;
  action?: React.ReactNode;
  height?: number;
}) {
  const months = assets.monthEnds;
  return (
    <ChartFrame
      title="共通資産合計の推移（月末）"
      subtitle={`${formatYearMonthJa(months[0]!.month)}〜${formatYearMonthJa(months.at(-1)!.month)}・月末残高が揃っていない月は線を途切れさせます`}
      action={action}
      table={{
        caption: "共通資産合計の月末残高",
        columns: ["月末", "合計"],
        rows: months.map((m) => [
          formatYearMonthJa(m.month),
          m.total === null ? "—" : formatYen(m.total),
        ]),
      }}
    >
      <LineChart
        ariaLabel="共通資産合計の推移の折れ線グラフ"
        height={height}
        labels={monthLabels(months)}
        titles={months.map((m) => `${formatYearMonthJa(m.month)}末`)}
        series={[
          {
            key: "total",
            label: "共通資産合計",
            color: "var(--series-7)",
            values: months.map((m) => m.total),
          },
        ]}
      />
    </ChartFrame>
  );
}

export function AccountBalanceChart({
  assets,
  account,
  color,
}: {
  assets: AssetOverviewDto;
  account: AccountDto;
  color: string;
}) {
  const months = assets.monthEnds;
  const values = months.map(
    (m) => m.balances.find((b) => b.accountId === account.id)?.amount ?? null,
  );
  return (
    <ChartFrame
      title={`${kindLabel(account)}の残高推移（月末）`}
      subtitle={account.name}
      table={{
        caption: `${account.name}の月末残高`,
        columns: ["月末", "残高"],
        rows: months.map((m, i) => [
          formatYearMonthJa(m.month),
          values[i] === null ? "未登録" : formatYen(values[i]!),
        ]),
      }}
    >
      <LineChart
        ariaLabel={`${account.name}の残高推移の折れ線グラフ`}
        height={180}
        labels={monthLabels(months)}
        titles={months.map((m) => `${formatYearMonthJa(m.month)}末`)}
        series={[{ key: account.id, label: account.name, color, values }]}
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
  const [limit, setLimit] = useState(20);
  const shown = assets.history.slice(0, limit);
  return (
    <Card title="残高の記録履歴">
      {assets.history.length === 0 ? (
        <p className={css({ fontSize: "sm", color: "text.tertiary" })}>
          まだ残高は記録されていません。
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
                onClick={() => {
                  if (
                    !window.confirm(
                      `${formatDateShort(record.date)}の「${accountName(assets.accounts, record.accountId)}」の残高記録を削除します。よろしいですか？`,
                    )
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
          onClick={() => setLimit((l) => l + 40)}
        >
          さらに表示（残り{assets.history.length - limit}件）
        </button>
      )}
    </Card>
  );
}
