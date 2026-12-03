import {
  HouseholdCommandType,
  MEMO_MAX_LENGTH,
  formatYearMonthJa,
  type MonthDetailDto,
} from "@contracts/household-public";

import { Card } from "~/public/components/ui/household";
import { primaryButton, secondaryButton, textInputStyle } from "~/public/components/ui/primitives";
import { useSyncedDraft } from "~/public/hooks/use-synced-draft";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import { formatDateTime } from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

/** 月次メモ。その月の買い物や出来事を自由に記録する（改行はそのまま残る） */
export function MemoEditor({ detail }: { detail: MonthDetailDto }) {
  const memo = detail.memo;
  const sync = useSyncedDraft(
    { value: memo?.body ?? "", version: memo?.version ?? null },
    (a, b) => a === b,
  );
  const command = useHouseholdCommand();
  useUnsavedGuard(sync.dirty);
  const tooLong = sync.draft.length > MEMO_MAX_LENGTH;

  const save = () => {
    if (sync.draft.trim() === "" && memo && !window.confirm("メモを削除します。よろしいですか？"))
      return;
    const body = sync.draft;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveMonthlyMemo,
        month: detail.month,
        body,
        expectedVersion: sync.baseVersion,
      },
      { onSuccess: () => sync.markSaved(body.trim() === "" ? "" : body.replace(/\r\n?/g, "\n")) },
    );
  };

  return (
    <Card title={`${formatYearMonthJa(detail.month)}のメモ`} className="no-print">
      <label htmlFor="monthly-memo" className={css({ srOnly: true })}>
        {formatYearMonthJa(detail.month)}のメモ
      </label>
      <textarea
        id="monthly-memo"
        value={sync.draft}
        onChange={(event) => sync.setDraft(event.target.value)}
        rows={6}
        placeholder={"例）ダイニングテーブルを購入した！\n結婚式の前撮り費用を支払った"}
        className={cx(
          textInputStyle,
          css({ py: "3", lineHeight: "1.7", resize: "vertical", minH: "140px" }),
        )}
      />
      <div
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "2",
          mt: "2",
          flexWrap: "wrap",
        })}
      >
        <div
          className={css({
            flex: "1",
            fontSize: "xs",
            color: tooLong ? "error.text" : "text.tertiary",
            minW: "0",
          })}
        >
          {sync.draft.length.toLocaleString()} / {MEMO_MAX_LENGTH.toLocaleString()}文字
          {memo && (
            <span className={css({ ml: "2" })}>
              最終更新: {formatDateTime(memo.updatedAt)}
              {memo.updatedByName && `（${memo.updatedByName}）`}
            </span>
          )}
        </div>
        {sync.dirty && (
          <button
            type="button"
            className={cx(secondaryButton, css({ minH: "44px" }))}
            onClick={sync.reset}
          >
            取り消す
          </button>
        )}
        <button
          type="button"
          className={cx(primaryButton, css({ minH: "44px" }))}
          disabled={!sync.dirty || tooLong || command.isPending}
          onClick={save}
        >
          {command.isPending ? "保存中…" : "メモを保存"}
        </button>
      </div>
    </Card>
  );
}
