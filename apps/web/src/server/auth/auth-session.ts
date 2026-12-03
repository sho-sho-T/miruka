import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { getViewer } from "./viewer.server";

export type { Viewer, ViewerResult } from "./viewer.server";

/** 画面の表示前に、ログイン状態とアクセス可否を確認する */
export const fetchViewer = createServerFn({ method: "GET" }).handler(async () => {
  return getViewer(getRequest());
});
