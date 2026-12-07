import { BACKUP_FORMAT, BACKUP_TABLES, isBackupFile, type BackupFile, type BackupTable } from "@/lib/backup";

// Pure steps of a restore: read the file, decide what goes where. The writes
// are in lib/api/restore.ts. A restore adds and updates; it never deletes.

export type ParseResult = { ok: true; file: BackupFile } | { ok: false; message: string };

/**
 * Reads a backup file's text and checks its shape, so nothing downstream
 * meets a surprise. A table left out of the file is an empty one; a table
 * that is not a list is a broken file.
 */
export function parseBackup(text: string): ParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, message: "That file is not valid JSON." };
  }
  if (!isBackupFile(value)) return { ok: false, message: "That file is not a Kayv backup." };
  if (value.format > BACKUP_FORMAT) {
    return { ok: false, message: "That backup was made by a newer version of the app. Update first." };
  }
  const tables = value.tables as Record<string, unknown>;
  for (const table of BACKUP_TABLES) {
    if (tables[table] === undefined) tables[table] = [];
    else if (!Array.isArray(tables[table])) return { ok: false, message: `The "${table}" part of that file is damaged.` };
  }
  const file: BackupFile = {
    ...value,
    exported_at: typeof value.exported_at === "string" ? value.exported_at : "",
    account: typeof value.account === "string" ? value.account : null,
    missing: Array.isArray(value.missing) ? value.missing.filter((m): m is BackupTable => typeof m === "string") : [],
  };
  return { ok: true, file };
}

/**
 * Tables the restore writes, parents first. Rewards are left out: the
 * database awards them itself as the checks, tasks, and savings go back in.
 */
export const RESTORE_TABLES: BackupTable[] = BACKUP_TABLES.filter((t) => t !== "game_rewards");

/** What a row is matched on. Everything has an `id` except the one-per-person profile. */
export const PRIMARY_KEYS: Partial<Record<BackupTable, string>> = {
  game_profiles: "user_id",
};

export function conflictKey(table: BackupTable): string {
  return PRIMARY_KEYS[table] ?? "id";
}

/**
 * Where a table has a real-world key besides its id, a row from the file may
 * clash with one already there (the same journal day, the same habit on the
 * same date). Such a row is then merged into the existing one, keeping the
 * existing id. Only leaf tables are listed: nothing points at their ids.
 * For tasks and expenses the key only exists on rows a repeating rule made;
 * a null in it never clashes, so hand-made rows are not merged this way.
 */
export const NATURAL_KEYS: Partial<Record<BackupTable, string>> = {
  journal_entries: "user_id,date",
  budgets: "user_id,category,month",
  expense_categories: "user_id,kind,name",
  habit_checks: "habit_id,date",
  tasks: "recurrence_id,due_date",
  expenses: "recurrence_id,date",
};

/** True when every column of the natural key has a value, so a merge on it can find a row. */
export function hasNaturalKey(table: BackupTable, row: Record<string, unknown>): boolean {
  const key = NATURAL_KEYS[table];
  if (!key) return false;
  return key.split(",").every((col) => row[col] !== null && row[col] !== undefined);
}

/** Columns that point at another table's id, rewritten when ids are remapped. */
export const FOREIGN_KEYS: Partial<Record<BackupTable, string[]>> = {
  recurrences: ["project_id"],
  tasks: ["project_id", "recurrence_id"],
  expenses: ["recurrence_id", "goal_id"],
  habit_checks: ["habit_id"],
};

export type RestoreRow = Record<string, unknown> & { id?: string; user_id: string };

export type RestorePlan = { table: BackupTable; rows: RestoreRow[] }[];

export type PlanOptions = {
  /**
   * Give every row a fresh id and rewrite the links between them. Used when
   * adopting another account's file: its ids may still exist in this
   * database under the other account, where they can be neither seen nor
   * reused.
   */
  freshIds?: boolean;
  /** Where fresh ids come from; the default is the platform's UUID generator. */
  newId?: () => string;
};

/**
 * The rows to write, in order, every one stamped with the signed-in person's
 * id: row-level security would refuse any other.
 */
export function planRestore(file: BackupFile, userId: string, options: PlanOptions = {}): RestorePlan {
  const newId = options.newId ?? (() => crypto.randomUUID());
  const idMap = new Map<string, string>();
  if (options.freshIds) {
    for (const table of RESTORE_TABLES) {
      for (const row of file.tables[table] as unknown as Record<string, unknown>[]) {
        if (typeof row.id === "string") idMap.set(row.id, newId());
      }
    }
  }
  const remap = (value: unknown): unknown => (typeof value === "string" ? (idMap.get(value) ?? value) : value);

  const plan: RestorePlan = [];
  for (const table of RESTORE_TABLES) {
    const rows = (file.tables[table] ?? []) as unknown as Record<string, unknown>[];
    if (rows.length === 0) continue;
    plan.push({
      table,
      rows: rows.map((r) => {
        const row: RestoreRow = { ...r, user_id: userId };
        if (options.freshIds) {
          if (typeof row.id === "string") row.id = remap(row.id) as string;
          for (const col of FOREIGN_KEYS[table] ?? []) row[col] = remap(row[col]);
        }
        return row;
      }),
    });
  }
  return plan;
}

/** How many rows a plan writes. */
export function planSize(plan: RestorePlan): number {
  return plan.reduce((sum, step) => sum + step.rows.length, 0);
}

/** Rows in batches small enough for one request. */
export function chunk<T>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

/**
 * Whether the file came from a different account than the one signed in.
 * A file that names an account is foreign unless the signed-in email matches;
 * with no email to compare, it is treated as foreign and the person decides.
 */
export function isForeignBackup(file: BackupFile, email: string | null | undefined): boolean {
  if (!file.account) return false;
  if (!email) return true;
  return file.account.trim().toLowerCase() !== email.trim().toLowerCase();
}
