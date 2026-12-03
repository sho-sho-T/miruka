import {
  HouseholdCommandType,
  MEMO_MAX_LENGTH,
  formatYearMonthJa,
  type MonthDetailDto,
} from "@contracts/household-public";
import { useEffect, useRef } from "react";

import { useConfirm } from "~/public/components/ui/confirm";
import { Card } from "~/public/components/ui/household";
import { primaryButton, secondaryButton, textInputStyle } from "~/public/components/ui/primitives";
import { useSyncedDraft } from "~/public/hooks/use-synced-draft";
import { useUnsavedGuard } from "~/public/hooks/use-unsaved-guard";
import { formatDateTime } from "~/public/lib/format";
import { useHouseholdCommand } from "~/public/lib/queries";
import { css, cx } from "~/styled-system/css";

/**
 * 月次メモの入力欄。その月の買い物や出来事を自由に記録する（改行はそのまま残る）。
 * カードの中やホームなど、置き場所を選ばないよう枠は持たない。
 */
export function MemoForm({
  detail,
  onSaved,
  onCancel,
  focusOnMount,
}: {
  detail: MonthDetailDto;
  /** 保存できたあとに呼ぶ（ホームで入力欄を閉じるなど） */
  onSaved?: () => void;
  /** 指定すると、変更が無くても「やめる」を出す */
  onCancel?: () => void;
  /** 「メモを書く」を押した直後に入力を始められるようにする（利用者の操作によるフォーカス移動） */
  focusOnMount?: boolean;
}) {
  const memo = detail.memo;
  const sync = useSyncedDraft(
    { value: memo?.body ?? "", version: memo?.version ?? null },
    (a, b) => a === b,
  );
  const command = useHouseholdCommand();
  const confirm = useConfirm();
  useUnsavedGuard(sync.dirty);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!focusOnMount) return;
    const textarea = textareaRef.current;
    textarea?.focus();
    textarea?.setSelectionRange(textarea.value.length, textarea.value.length);
  }, [focusOnMount]);
  const tooLong = sync.draft.length > MEMO_MAX_LENGTH;
  // 上限が近づくまでは文字数を出さない（書く前から「10,000文字」と言われても役に立たない）
  const showCount = sync.draft.length > MEMO_MAX_LENGTH * 0.8;

  const save = async () => {
    if (
      sync.draft.trim() === "" &&
      memo &&
      !(await confirm({
        title: "メモを削除しますか？",
        description: `${formatYearMonthJa(detail.month)}のメモが空になります。`,
        confirmLabel: "削除する",
        destructive: true,
      }))
    )
      return;
    const body = sync.draft;
    command.mutate(
      {
        commandType: HouseholdCommandType.SaveMonthlyMemo,
        month: detail.month,
        body,
        expectedVersion: sync.baseVersion,
      },
      {
        onSuccess: () => {
          sync.markSaved(body.trim() === "" ? "" : body.replace(/\r\n?/g, "\n"));
          onSaved?.();
        },
      },
    );
  };

  return (
    <div>
      <label htmlFor="monthly-memo" className={css({ srOnly: true })}>
        {formatYearMonthJa(detail.month)}のメモ
      </label>
      <textarea
        id="monthly-memo"
        value={sync.draft}
        ref={textareaRef}
        onChange={(event) => sync.setDraft(event.target.value)}
        rows={5}
        aria-invalid={tooLong || undefined}
        aria-describedby="monthly-memo-meta"
        placeholder={"例）ダイニングテーブルを買った！\n結婚式の前撮り費用を支払った"}
        className={cx(
          textInputStyle,
          css({ py: "3", lineHeight: "1.7", resize: "vertical", minH: "128px", display: "block" }),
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
          id="monthly-memo-meta"
          className={css({
            flex: "1 1 120px",
            fontSize: "xs",
            color: tooLong ? "error.text" : "text.tertiary",
            minW: "0",
            lineHeight: "1.6",
          })}
        >
          {showCount && (
            <span className={css({ mr: "2" })}>
              {sync.draft.length.toLocaleString()} / {MEMO_MAX_LENGTH.toLocaleString()}文字
              {tooLong && "（長すぎます）"}
            </span>
          )}
          {memo && (
            <span>
              最終更新: {formatDateTime(memo.updatedAt)}
              {memo.updatedByName && `（${memo.updatedByName}）`}
            </span>
          )}
        </div>
        {(sync.dirty || onCancel) && (
          <button
            type="button"
            className={cx(secondaryButton, css({ minH: "44px" }))}
            onClick={() => {
              sync.reset();
              onCancel?.();
            }}
          >
            {sync.dirty ? "取り消す" : "やめる"}
          </button>
        )}
        <button
          type="button"
          className={cx(primaryButton, css({ minH: "44px" }))}
          disabled={!sync.dirty || tooLong || command.isPending}
          onClick={() => void save()}
        >
          {command.isPending ? "保存中…" : "メモを保存"}
        </button>
      </div>
    </div>
  );
}

/** 月次メモのカード（ふりかえり画面用） */
export function MemoEditor({ detail }: { detail: MonthDetailDto }) {
  return (
    <Card title={`${formatYearMonthJa(detail.month)}のメモ`} className="no-print">
      <p className={css({ fontSize: "xs", color: "text.tertiary", mb: "2", lineHeight: "1.7" })}>
        大きな買い物やできごとを残しておくと、あとで数字の理由が思い出せます。ふたりとも書けます。
      </p>
      <MemoForm detail={detail} />
    </Card>
  );
}
