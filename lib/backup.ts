import { normalizeKind } from "@/lib/expenses";
import type {
  Budget,
  CustomCategory,
  Expense,
  GameProfileRow,
  GameReward,
  Habit,
  HabitCheck,
  JournalEntry,
  Project,
  Recurrence,
  SavingsGoal,
  Task,
} from "@/lib/types";

// The shape of an export file and the pure steps that build one. Nothing here
// touches the network: lib/api/backup.ts fetches the rows and this turns them
// into text the person can keep.

/** Bumped when the file's shape changes in a way a future restore must know. */
export const BACKUP_FORMAT = 1;

export type BackupTables = {
  projects: Project[];
  tasks: Task[];
  journal_entries: JournalEntry[];
  expenses: Expense[];
  expense_categories: CustomCategory[];
  recurrences: Recurrence[];
  budgets: Budget[];
  habits: Habit[];
  habit_checks: HabitCheck[];
  savings_goals: SavingsGoal[];
  game_profiles: GameProfileRow[];
  game_rewards: GameReward[];
};

export type BackupTable = keyof BackupTables;

/** Every table in the file, in a restore-friendly order (parents before children). */
export const BACKUP_TABLES: BackupTable[] = [
  "projects",
  "recurrences",
  "tasks",
  "journal_entries",
  "expense_categories",
  "savings_goals",
  "expenses",
  "budgets",
  "habits",
  "habit_checks",
  "game_profiles",
  "game_rewards",
];

/** Plain names for the counts line. */
export const TABLE_LABELS: Record<BackupTable, string> = {
  projects: "projects",
  recurrences: "repeating rules",
  tasks: "tasks",
  journal_entries: "journal entries",
  expense_categories: "custom categories",
  savings_goals: "savings goals",
  expenses: "money entries",
  budgets: "budgets",
  habits: "habits",
  habit_checks: "habit checks",
  game_profiles: "world profile",
  game_rewards: "rewards",
};

export type BackupFile = {
  app: "kayv";
  format: number;
  exported_at: string;
  /** Whose data; a restore refuses a file from another account unless told otherwise. */
  account: string | null;
  /** Tables that could not be read (a migration not applied); empty when complete. */
  missing: BackupTable[];
  tables: BackupTables;
};

export function emptyTables(): BackupTables {
  return {
    projects: [],
    tasks: [],
    journal_entries: [],
    expenses: [],
    expense_categories: [],
    recurrences: [],
    budgets: [],
    habits: [],
    habit_checks: [],
    savings_goals: [],
    game_profiles: [],
    game_rewards: [],
  };
}

export function buildBackup(
  tables: BackupTables,
  options: { account: string | null; missing?: BackupTable[]; now?: Date }
): BackupFile {
  return {
    app: "kayv",
    format: BACKUP_FORMAT,
    exported_at: (options.now ?? new Date()).toISOString(),
    account: options.account,
    missing: options.missing ?? [],
    tables,
  };
}

/** `kayv-backup-2026-12-07.json`; dated so several keep apart. */
export function backupFilename(now: Date, extension: "json" | "csv", stem = "kayv-backup"): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${stem}-${y}-${m}-${d}.${extension}`;
}

/** How many rows the file holds, in total and per table (non-empty only). */
export function summarizeBackup(file: BackupFile): { total: number; parts: string[] } {
  let total = 0;
  const parts: string[] = [];
  for (const table of BACKUP_TABLES) {
    const n = file.tables[table].length;
    if (n === 0) continue;
    total += n;
    parts.push(`${n} ${TABLE_LABELS[table]}`);
  }
  return { total, parts };
}

/** Whether a parsed object is a backup this app wrote. */
export function isBackupFile(value: unknown): value is BackupFile {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return v.app === "kayv" && typeof v.format === "number" && typeof v.tables === "object" && v.tables !== null;
}

// ── Money as a spreadsheet ──────────────────────────────────────────────────

/** Quotes a cell the way spreadsheets expect; a leading formula character is neutralised. */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // A cell starting with =, +, -, or @ would run as a formula when opened.
  if (/^[=+\-@]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const MONEY_CSV_HEADER = ["date", "kind", "amount", "category", "description", "goal", "repeating", "id"];

/** Marks the text as UTF-8 for Excel on Windows, which otherwise reads it as ANSI and garbles Burmese. */
export const CSV_BOM = "\uFEFF";

/**
 * Every money entry as one CSV row, in the order given (the export reads
 * oldest first). Amounts are positive with the kind beside them, as in the
 * app; a sheet can sign them with one formula.
 */
export function moneyCsv(entries: Expense[], goals: Pick<SavingsGoal, "id" | "name">[] = []): string {
  const goalName = new Map(goals.map((g) => [g.id, g.name]));
  const lines = [CSV_BOM + MONEY_CSV_HEADER.join(",")];
  for (const e of entries) {
    lines.push(
      [
        e.date,
        normalizeKind(e.kind),
        e.amount,
        e.category,
        e.description ?? "",
        e.goal_id ? (goalName.get(e.goal_id) ?? "") : "",
        e.recurrence_id ? "yes" : "",
        e.id,
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return lines.join("\r\n") + "\r\n";
}
