import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "drizzle-kit";

const currentDirPath = path.dirname(fileURLToPath(import.meta.url));

// drizzle-kit はマイグレーション履歴の読み込み時に `./` を前置するため、cwd からの相対パスで渡す
const fromCwd = (target: string) => path.relative(process.cwd(), path.join(currentDirPath, target));

export default defineConfig({
  dialect: "sqlite",
  schema: fromCwd("src/schema.ts"),
  out: fromCwd("src/migrations"),
  strict: true,
  verbose: true,
});
