import { useBlocker } from "@tanstack/react-router";

const MESSAGE = "保存していない変更があります。変更を破棄して移動しますか？";

/** 保存していない変更があるときに、画面の移動・再読み込み・タブを閉じる操作を確認する */
export function useUnsavedGuard(dirty: boolean) {
  useBlocker({
    shouldBlockFn: () => (dirty ? !window.confirm(MESSAGE) : false),
    enableBeforeUnload: () => dirty,
  });
}
