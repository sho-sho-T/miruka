import { useState } from "react";

export interface Versioned<T> {
  readonly value: T;
  readonly version: number | null;
}

/**
 * 1つの値の編集用の下書き。
 * - 編集していない間は、サーバーの最新値（相手の更新を含む）に追従する
 * - 編集中は、編集を始めた時点の version を保存時の基準にする（楽観ロック）
 */
export function useSyncedDraft<T>(server: Versioned<T>, isSame: (draft: T, saved: T) => boolean) {
  const [base, setBase] = useState(server);
  const [draft, setDraft] = useState(server.value);
  const dirty = !isSame(draft, base.value);

  // 描画中に状態を合わせる（React 推奨の「props の変化に合わせて state を調整する」パターン）
  if (!dirty && (server.version !== base.version || !isSame(server.value, base.value))) {
    setBase(server);
    setDraft(server.value);
  }

  return {
    draft,
    setDraft,
    dirty,
    baseVersion: base.version,
    /** 保存できたら、保存した値を基準にする（再取得後にサーバーの version に追従する） */
    markSaved: (value: T) => {
      setBase((prev) => ({ ...prev, value }));
      setDraft(value);
    },
    reset: () => setDraft(base.value),
  };
}
