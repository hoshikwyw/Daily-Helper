import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { isSchemaError } from "@/lib/db";
import { getSession } from "@/lib/api/auth";
import { TABLE_LABELS, type BackupFile, type BackupTable } from "@/lib/backup";
import { NATURAL_KEYS, chunk, conflictKey, hasNaturalKey, planRestore, type RestoreRow } from "@/lib/restore";

// Writes a backup back into the signed-in person's account. Every row is
// upserted by its key, so running the same file twice changes nothing the
// second time, and nothing is ever deleted. Row-level security applies to
// each write, so this can only ever touch the caller's own rows.

const BATCH = 200;

export type TableReport = {
  table: BackupTable;
  label: string;
  /** Rows written (inserted or updated). */
  written: number;
  /** Why the table stopped, when it did. */
  error?: string;
  /** True when the table or a column is not in this database yet. */
  schema?: boolean;
};

export type RestoreReport = { ok: true; tables: TableReport[] } | { ok: false; message: string };

export type RestoreOptions = {
  /** The file is another account's: give its rows fresh ids (see lib/restore.ts). */
  adopt?: boolean;
};

const UNIQUE_VIOLATION = "23505";

type Failure = { message: string; schema: boolean };

function failure(error: PostgrestError): Failure {
  return {
    message: error.details ? `${error.message} (${error.details})` : error.message,
    schema: isSchemaError(error),
  };
}

/** One batch by key; on a real-world key clash, row by row, merging into what exists. */
async function writeBatch(table: BackupTable, rows: RestoreRow[]): Promise<{ written: number; error?: Failure }> {
  const key = conflictKey(table);
  const byKey = await supabase.from(table).upsert(rows as never, { onConflict: key });
  if (!byKey.error) return { written: rows.length };
  const natural = NATURAL_KEYS[table];
  if (byKey.error.code !== UNIQUE_VIOLATION || !natural) return { written: 0, error: failure(byKey.error) };

  // Some row in the batch exists under another id (the same journal day,
  // say). Each row is tried alone: by id first, then merged onto the existing
  // row by its natural key, keeping that row's id.
  let written = 0;
  for (const row of rows) {
    const one = await supabase.from(table).upsert([row] as never, { onConflict: key });
    if (!one.error) {
      written += 1;
      continue;
    }
    if (one.error.code !== UNIQUE_VIOLATION) return { written, error: failure(one.error) };
    if (!hasNaturalKey(table, row)) {
      // A hand-made task or entry whose id belongs to another row: merging
      // would mean guessing, and inserting a copy would not be a restore.
      return {
        written,
        error: { message: "A record with the same id already exists and could not be matched.", schema: false },
      };
    }
    const rest: RestoreRow = { ...row };
    delete rest.id;
    const merged = await supabase.from(table).upsert([rest] as never, { onConflict: natural });
    if (merged.error) return { written, error: failure(merged.error) };
    written += 1;
  }
  return { written };
}

/**
 * Restores the file, table by table in dependency order, and reports what
 * happened to each. A table that fails stops only itself; later tables that
 * depend on it may then fail too, and say so.
 */
export async function restoreBackup(
  file: BackupFile,
  options: RestoreOptions = {},
  onProgress?: (done: number, total: number) => void
): Promise<RestoreReport> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Sign in again to restore." };

  const plan = planRestore(file, session.user.id, { freshIds: options.adopt });
  const total = plan.reduce((n, step) => n + step.rows.length, 0);
  let done = 0;
  const tables: TableReport[] = [];

  for (const step of plan) {
    const report: TableReport = { table: step.table, label: TABLE_LABELS[step.table], written: 0 };
    for (const batch of chunk(step.rows, BATCH)) {
      const result = await writeBatch(step.table, batch);
      report.written += result.written;
      done += result.written;
      onProgress?.(done, total);
      if (result.error) {
        report.error = result.error.message;
        report.schema = result.error.schema;
        break;
      }
    }
    tables.push(report);
  }
  return { ok: true, tables };
}
