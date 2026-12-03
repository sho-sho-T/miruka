import { useCallback, useMemo, useState } from "react";

import { parseAmountInput } from "~/public/lib/format";

export interface ServerAmount {
  readonly value: number | null;
  readonly version: number | null;
}

interface Draft {
  readonly text: string;
  /** 編集を始めた時点のサーバーの値と version（楽観ロックの基準） */
  readonly base: ServerAmount;
}

export interface AmountChange {
  readonly key: string;
  readonly amount: number | null;
  readonly expectedVersion: number | null;
}

/**
 * 金額の一括入力の下書き。
 *
 * - 編集した項目だけを下書きとして持ち、編集を始めた時点の値と version を覚えておく
 *   （編集中に相手の更新を読み直しても、保存時に食い違いを検出できる）
 * - 空欄は「未入力に戻す」
 */
export function useAmountDrafts(server: (key: string) => ServerAmount) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const setText = useCallback(
    (key: string, text: string) => {
      setDrafts((prev) => {
        const base = prev[key]?.base ?? server(key);
        const parsed = parseAmountInput(text);
        if (parsed.ok && parsed.value === base.value) {
          const { [key]: _removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [key]: { text, base } };
      });
    },
    [server],
  );

  const reset = useCallback(() => setDrafts({}), []);

  const state = useMemo(() => {
    const errors: Record<string, string> = {};
    const changes: AmountChange[] = [];
    for (const [key, draft] of Object.entries(drafts)) {
      const parsed = parseAmountInput(draft.text);
      if (!parsed.ok) {
        errors[key] = parsed.message;
        continue;
      }
      if (parsed.value !== draft.base.value) {
        changes.push({ key, amount: parsed.value, expectedVersion: draft.base.version });
      }
    }
    return { errors, changes, dirty: Object.keys(drafts).length > 0 };
  }, [drafts]);

  /** 画面に表示する値（下書きがあれば下書き） */
  const effectiveValue = useCallback(
    (key: string): number | null => {
      const draft = drafts[key];
      if (!draft) return server(key).value;
      const parsed = parseAmountInput(draft.text);
      return parsed.ok ? parsed.value : (draft.base.value ?? null);
    },
    [drafts, server],
  );

  return {
    drafts,
    setText,
    reset,
    effectiveValue,
    textOf: (key: string, format: (value: number | null) => string) =>
      drafts[key]?.text ?? format(server(key).value),
    ...state,
  };
}
