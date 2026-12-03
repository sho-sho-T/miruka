import {
  HouseholdCommandType,
  formatYearMonthJa,
  type MonthDetailDto,
} from "@contracts/household-public";

import { useConfirm } from "~/public/components/ui/confirm";
import { Card } from "~/public/components/ui/household";
import { chipButtonTonal, dangerButton, primaryButton } from "~/public/components/ui/primitives";
import { useSyncedDraft } from "~/public/hooks/use-synced-draft";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import { amountToInput, formatDateTime, formatYen, parseAmountInput } from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

import { AmountField } from "./amount-field";

/** 共通口座への月間入金合計の登録・編集・削除 */
export function IncomeEditor({ detail }: { detail: MonthDetailDto }) {
  const income = detail.income;
  const sameAmount = (a: string, b: string) => {
    const pa = parseAmountInput(a);
    const pb = parseAmountInput(b);
    return pa.ok && pb.ok && pa.value === pb.value;
  };
  const sync = useSyncedDraft(
    { value: amountToInput(income?.amount), version: income?.version ?? null },
    sameAmount,
  );
  const text = sync.draft;
  const setText = sync.setDraft;
  const command = useHouseholdCommand();
  const confirm = useConfirm();
  const parsed = parseAmountInput(text);
  const dirty = sync.dirty;
  useUnsavedGuard(dirty);

  const submit = (amount: number | null) =>
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveMonthlyIncome,
        month: detail.month,
        amount,
        expectedVersion: sync.baseVersion,
      },
      { onSuccess: () => sync.markSaved(amountToInput(amount)) },
    );

  const confirmDelete = () =>
    confirm({
      title: "この月の収入を削除しますか？",
      description: "金額を消して、まだ入力していない状態に戻します。",
      confirmLabel: "削除する",
      destructive: true,
    });
  const previousIncome = detail.previousSummary.income;
  const future = detail.month > detail.today.slice(0, 7);

  return (
    <Card title={`${formatYearMonthJa(detail.month)}の収入`}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!parsed.ok || !dirty || command.isPending) return;
          if (parsed.value === null && income && !(await confirmDelete())) return;
          submit(parsed.value);
        }}
        className={css({ display: "flex", flexDirection: "column", gap: "2" })}
      >
        <label htmlFor="income-amount" className={css({ fontSize: "sm", fontWeight: "bold" })}>
          共通口座への入金合計
        </label>
        <div
          className={css({ display: "flex", gap: "2", alignItems: "flex-start", flexWrap: "wrap" })}
        >
          <div className={css({ flex: "1 1 180px", maxW: "320px" })}>
            <AmountField
              id="income-amount"
              index={0}
              group="income"
              value={text}
              onChange={setText}
              invalid={!parsed.ok}
              disabled={future}
              describedBy={!parsed.ok ? "income-amount-error" : "income-amount-hint"}
              placeholder="金額"
              enterKeyHint="done"
            />
            {!parsed.ok && (
              <div
                id="income-amount-error"
                className={css({ fontSize: "xs", color: "error.text", mt: "1" })}
              >
                {parsed.message}
              </div>
            )}
          </div>
          <button
            type="submit"
            className={cx(primaryButton, css({ minH: "44px" }))}
            disabled={!dirty || !parsed.ok || command.isPending}
          >
            {command.isPending ? "保存中…" : "保存"}
          </button>
          {income && (
            <button
              type="button"
              className={cx(dangerButton, css({ minH: "44px" }))}
              disabled={command.isPending}
              onClick={async () => {
                if (await confirmDelete()) submit(null);
              }}
            >
              削除
            </button>
          )}
        </div>
        {!income && previousIncome !== null && !future && text === "" && (
          <div>
            <button
              type="button"
              className={chipButtonTonal}
              onClick={() => setText(amountToInput(previousIncome))}
            >
              先月と同じ {formatYen(previousIncome)} を入れる
            </button>
          </div>
        )}
        {income && (
          <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
            最終更新: {formatDateTime(income.updatedAt)}
            {income.updatedByName && `（${income.updatedByName}）`}
          </p>
        )}
        <p
          id="income-amount-hint"
          className={css({ fontSize: "xs", color: "text.tertiary", lineHeight: "1.8", mt: "1" })}
        >
          ふたりがそれぞれの口座から共通口座に入れたお金など、外から入ってきた金額の合計です。メイン口座と貯蓄用口座のあいだの移動は含めません。
        </p>
      </form>
    </Card>
  );
}
