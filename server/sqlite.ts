import { DatabaseSync } from "node:sqlite";

/**
 * Checks whether Node's built-in SQLite engine (node:sqlite) is available
 * in the current runtime. Used by Part C to index orders for fast lookup.
 */
export function checkSqliteSupport(): { supported: boolean; engine: string } {
  try {
    const db = new DatabaseSync(":memory:");
    const row = db.prepare("SELECT sqlite_version() AS version").get() as
      | { version?: string }
      | undefined;
    db.close();
    return {
      supported: true,
      engine: `node:sqlite (SQLite ${row?.version ?? "built-in"})`,
    };
  } catch {
    return {
      supported: false,
      engine: "unavailable",
    };
  }
}
