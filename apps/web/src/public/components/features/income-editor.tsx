import {
  HouseholdCommandType,
  formatYearMonthJa,
  type MonthDetailDto,
} from "@contracts/household-public";

import { Card } from "~/public/components/ui/household";
import { dangerButton, primaryButton } from "~/public/components/ui/primitives";
import { useSyncedDraft } from "~/public/hooks/use-synced-draft";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import { amountToInput, formatDateTime, parseAmountInput } from "~/public/lib/format";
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

  return (
    <Card title={`${formatYearMonthJa(detail.month)}の収入`}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!parsed.ok) return;
          if (
            parsed.value === null &&
            income &&
            !window.confirm("この月の収入を削除して未入力に戻します。よろしいですか？")
          )
            return;
          submit(parsed.value);
        }}
        className={css({ display: "flex", flexDirection: "column", gap: "3" })}
      >
        <label htmlFor="income-amount" className={css({ fontSize: "sm", fontWeight: "bold" })}>
          共通口座への入金合計
        </label>
        <div
          className={css({ display: "flex", gap: "2", alignItems: "flex-start", flexWrap: "wrap" })}
        >
          <div className={css({ flex: "1 1 200px", maxW: "320px" })}>
            <AmountField
              id="income-amount"
              index={0}
              group="income"
              value={text}
              onChange={setText}
              invalid={!parsed.ok}
            />
            {!parsed.ok && (
              <div className={css({ fontSize: "xs", color: "error.text", mt: "1" })}>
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
              onClick={() => {
                if (window.confirm("この月の収入を削除して未入力に戻します。よろしいですか？"))
                  submit(null);
              }}
            >
              削除
            </button>
          )}
        </div>
        {income && (
          <p className={css({ fontSize: "xs", color: "text.tertiary" })}>
            最終更新: {formatDateTime(income.updatedAt)}
            {income.updatedByName && `（${income.updatedByName}）`}
          </p>
        )}
        <ul
          className={css({
            fontSize: "xs",
            color: "text.tertiary",
            lineHeight: "1.8",
            pl: "4",
            listStyle: "disc",
          })}
        >
          <li>
            それぞれの個人口座から共通口座への入金など、外部から共通口座に入ったお金の合計を入力します。
          </li>
          <li>メイン口座と貯蓄用口座の間の移動は収入に含めません。</li>
          <li>空欄で保存すると「未入力」に戻ります（0円とは区別されます）。</li>
        </ul>
      </form>
    </Card>
  );
}
