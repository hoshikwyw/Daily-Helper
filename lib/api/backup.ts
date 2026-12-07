import { supabase } from "@/lib/supabase";
import { isSchemaError } from "@/lib/db";
import { getSession } from "@/lib/api/auth";
import { BACKUP_TABLES, buildBackup, emptyTables, type BackupFile, type BackupTable, type BackupTables } from "@/lib/backup";
import type { Expense, SavingsGoal } from "@/lib/types";

// Reads everything the signed-in person owns, one table at a time. Row-level
// security limits each read to their own rows, so no filter is needed here;
// a table a pending migration has not created yet is reported as missing
// rather than failing the whole export.

export type ExportResult = { ok: true; file: BackupFile } | { ok: false; message: string };

// PostgREST answers at most its max-rows setting (1000 on Supabase) per
// request and says nothing about the rest, so every table is read in pages.
const PAGE = 1000;

type TableRead<T> = { rows: T[]; missing: boolean };

/**
 * Every row of one table, oldest first with the id as a tie-break so two
 * exports of the same data come out identical.
 */
async function readTable<T extends BackupTable>(table: T): Promise<TableRead<BackupTables[T][number]>> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order("created_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      if (isSchemaError(error)) return { rows: [], missing: true };
      throw new Error(error.message);
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return { rows: rows as BackupTables[T][number][], missing: false };
}

/** Everything, as one backup file. */
export async function exportAll(): Promise<ExportResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Sign in again to export." };
  try {
    const tables = emptyTables();
    const missing: BackupTable[] = [];
    const results = await Promise.all(BACKUP_TABLES.map((t) => readTable(t).then((r) => [t, r] as const)));
    for (const [table, result] of results) {
      (tables[table] as unknown[]) = result.rows;
      if (result.missing) missing.push(table);
    }
    return { ok: true, file: buildBackup(tables, { account: session.user.email ?? null, missing }) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Couldn't read your data." };
  }
}

export type MoneyExportResult =
  | { ok: true; expenses: Expense[]; goals: SavingsGoal[] }
  | { ok: false; message: string };

/** Just the ledger and the goals that name its contributions, for the CSV. */
export async function exportMoney(): Promise<MoneyExportResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Sign in again to export." };
  try {
    const [expenses, goals] = await Promise.all([readTable("expenses"), readTable("savings_goals")]);
    return { ok: true, expenses: expenses.rows, goals: goals.rows };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Couldn't read your data." };
  }
}
