import { useBlocker } from "@tanstack/react-router";

import { useConfirm } from "~/public/components/ui/confirm";

/** 保存していない変更があるときに、画面の移動・再読み込み・タブを閉じる操作を確認する */
export function useUnsavedGuard(dirty: boolean) {
  const confirm = useConfirm();
  useBlocker({
    shouldBlockFn: async () => {
      if (!dirty) return false;
      const leave = await confirm({
        title: "保存していない入力があります",
        description: "このまま移動すると、入力した内容は残りません。",
        confirmLabel: "保存せずに移動",
        cancelLabel: "入力に戻る",
        destructive: true,
      });
      return !leave;
    },
    enableBeforeUnload: () => dirty,
  });
}
