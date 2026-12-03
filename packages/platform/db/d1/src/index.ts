import type { D1Database } from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";

import { usersTable } from "./schema";

export { usersTable } from "./schema";
export type { NewUserRow, UserRow } from "./schema";

export function createD1Database(binding: D1Database) {
  return drizzle(binding, {
    schema: {
      users: usersTable,
    },
  });
}

export type AppDatabase = ReturnType<typeof createD1Database>;
