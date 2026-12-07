import { describe, expect, it } from "vitest";
import {
  BACKUP_FORMAT,
  BACKUP_TABLES,
  CSV_BOM,
  MONEY_CSV_HEADER,
  TABLE_LABELS,
  backupFilename,
  buildBackup,
  csvCell,
  emptyTables,
  isBackupFile,
  moneyCsv,
  summarizeBackup,
} from "@/lib/backup";
import type { Expense } from "@/lib/types";

function expense(patch: Partial<Expense> = {}): Expense {
  return {
    id: "e1",
    user_id: "u",
    kind: "expense",
    amount: 500,
    category: "Food & Drink",
    description: null,
    date: "2026-12-01",
    recurrence_id: null,
    goal_id: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...patch,
  };
}

describe("buildBackup", () => {
  it("stamps the file and keeps every table, present or missing", () => {
    const tables = emptyTables();
    tables.tasks = [{ id: "t" } as never];
    const file = buildBackup(tables, { account: "a@b.c", missing: ["savings_goals"], now: new Date("2026-12-07T10:00:00Z") });
    expect(file.app).toBe("kayv");
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.exported_at).toBe("2026-12-07T10:00:00.000Z");
    expect(file.account).toBe("a@b.c");
    expect(file.missing).toEqual(["savings_goals"]);
    expect(Object.keys(file.tables).sort()).toEqual([...BACKUP_TABLES].sort());
    expect(isBackupFile(file)).toBe(true);
    expect(isBackupFile({ app: "other" })).toBe(false);
    expect(isBackupFile(null)).toBe(false);
  });

  it("lists parents before children so a restore can follow the order", () => {
    const at = (t: string) => BACKUP_TABLES.indexOf(t as never);
    expect(at("projects")).toBeLessThan(at("tasks"));
    expect(at("recurrences")).toBeLessThan(at("tasks"));
    expect(at("recurrences")).toBeLessThan(at("expenses"));
    expect(at("savings_goals")).toBeLessThan(at("expenses"));
    expect(at("habits")).toBeLessThan(at("habit_checks"));
    for (const t of BACKUP_TABLES) expect(TABLE_LABELS[t]).toBeTruthy();
  });
});

describe("summarizeBackup", () => {
  it("counts rows and names only the tables with any", () => {
    const tables = emptyTables();
    tables.expenses = [expense(), expense({ id: "e2" })];
    tables.habits = [{ id: "h" } as never];
    const { total, parts } = summarizeBackup(buildBackup(tables, { account: null }));
    expect(total).toBe(3);
    expect(parts).toEqual(["2 money entries", "1 habits"]);
  });
});

describe("backupFilename", () => {
  it("dates the file in local time with two-digit parts", () => {
    expect(backupFilename(new Date(2026, 0, 5), "json")).toBe("kayv-backup-2026-01-05.json");
    expect(backupFilename(new Date(2026, 11, 7), "csv", "kayv-money")).toBe("kayv-money-2026-12-07.csv");
  });
});

describe("csvCell", () => {
  it("quotes what needs quoting and defuses formulas", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell(12)).toBe("12");
    expect(csvCell(null)).toBe("");
    expect(csvCell('say "hi", twice')).toBe('"say ""hi"", twice"');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("-5")).toBe("-5");
  });
});

describe("moneyCsv", () => {
  it("writes a header and one row per entry with the goal named", () => {
    const csv = moneyCsv(
      [
        expense({ description: "Lunch, late" }),
        expense({ id: "e2", kind: "income", amount: 1000, category: "Salary", recurrence_id: "r" }),
        expense({ id: "e3", category: "Savings", goal_id: "g1" }),
      ],
      [{ id: "g1", name: "Laptop" }]
    );
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe(CSV_BOM + MONEY_CSV_HEADER.join(","));
    expect(lines[1]).toBe('2026-12-01,expense,500,Food & Drink,"Lunch, late",,,e1');
    expect(lines[2]).toBe("2026-12-01,income,1000,Salary,,,yes,e2");
    expect(lines[3]).toBe("2026-12-01,expense,500,Savings,,Laptop,,e3");
  });

  it("treats a missing kind as an expense", () => {
    const csv = moneyCsv([expense({ kind: undefined as never })]);
    expect(csv.split("\r\n")[1].split(",")[1]).toBe("expense");
  });
});
