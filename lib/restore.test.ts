import { describe, expect, it } from "vitest";
import { BACKUP_FORMAT, BACKUP_TABLES, buildBackup, emptyTables } from "@/lib/backup";
import {
  FOREIGN_KEYS,
  NATURAL_KEYS,
  RESTORE_TABLES,
  chunk,
  conflictKey,
  hasNaturalKey,
  isForeignBackup,
  parseBackup,
  planRestore,
  planSize,
} from "@/lib/restore";

function sample() {
  const tables = emptyTables();
  tables.projects = [{ id: "p1", user_id: "old", name: "Site" } as never];
  tables.tasks = [{ id: "t1", user_id: "old", title: "Do", project_id: "p1", recurrence_id: null } as never];
  tables.habits = [{ id: "h1", user_id: "old", name: "Read" } as never];
  tables.habit_checks = [{ id: "c1", user_id: "old", habit_id: "h1", date: "2026-12-01" } as never];
  tables.game_profiles = [{ user_id: "old", avatar_id: "bloom", world_name: "Home" } as never];
  tables.game_rewards = [{ id: "r1", user_id: "old", xp: 5 } as never];
  return buildBackup(tables, { account: "me@example.com", now: new Date("2026-12-07T00:00:00Z") });
}

describe("parseBackup", () => {
  it("accepts a file this app wrote and refuses the rest with a reason", () => {
    const ok = parseBackup(JSON.stringify(sample()));
    expect(ok.ok).toBe(true);
    expect(parseBackup("{not json")).toEqual({ ok: false, message: "That file is not valid JSON." });
    expect(parseBackup(JSON.stringify({ hello: 1 })).ok).toBe(false);
    const newer = { ...sample(), format: BACKUP_FORMAT + 1 };
    const result = parseBackup(JSON.stringify(newer));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/newer version/);
  });

  it("fills in tables the file leaves out and refuses one that is not a list", () => {
    const sparse = parseBackup(JSON.stringify({ app: "kayv", format: 1, tables: {} }));
    expect(sparse.ok).toBe(true);
    if (sparse.ok) {
      for (const t of BACKUP_TABLES) expect(sparse.file.tables[t]).toEqual([]);
      expect(sparse.file.missing).toEqual([]);
      expect(sparse.file.account).toBeNull();
      expect(sparse.file.exported_at).toBe("");
    }
    const broken = parseBackup(JSON.stringify({ app: "kayv", format: 1, tables: { tasks: { id: "t" } } }));
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.message).toMatch(/tasks/);
    const oddMissing = parseBackup(JSON.stringify({ app: "kayv", format: 1, tables: {}, missing: "nope" }));
    expect(oddMissing.ok && oddMissing.file.missing).toEqual([]);
  });
});

describe("planRestore", () => {
  it("writes parents first, stamps the signed-in user, and leaves rewards to the database", () => {
    const plan = planRestore(sample(), "new-user");
    expect(plan.map((s) => s.table)).toEqual(["projects", "tasks", "habits", "habit_checks", "game_profiles"]);
    for (const step of plan) for (const row of step.rows) expect(row.user_id).toBe("new-user");
    expect(plan[1].rows[0]).toMatchObject({ id: "t1", project_id: "p1" });
    expect(planSize(plan)).toBe(5);
    expect(RESTORE_TABLES).not.toContain("game_rewards");
    expect(RESTORE_TABLES.length).toBe(BACKUP_TABLES.length - 1);
  });

  it("gives every row a fresh id and keeps the links between them when adopting", () => {
    let n = 0;
    const plan = planRestore(sample(), "new-user", { freshIds: true, newId: () => `fresh-${++n}` });
    const rows = Object.fromEntries(plan.map((s) => [s.table, s.rows]));
    const project = rows.projects[0];
    const task = rows.tasks[0];
    const habit = rows.habits[0];
    const check = rows.habit_checks[0];
    expect(project.id).toMatch(/^fresh-/);
    expect(task.id).toMatch(/^fresh-/);
    expect(task.project_id).toBe(project.id);
    expect(task.recurrence_id).toBeNull();
    expect(check.habit_id).toBe(habit.id);
    expect(rows.game_profiles[0].id).toBeUndefined();
    const ids = plan.flatMap((s) => s.rows.map((r) => r.id)).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("matches the one-per-person profile on user_id, everything else on id", () => {
    expect(conflictKey("game_profiles")).toBe("user_id");
    expect(conflictKey("tasks")).toBe("id");
    expect(NATURAL_KEYS.game_profiles).toBeUndefined();
  });

  it("merges on a natural key only for tables nothing else points at, and only when the key is filled", () => {
    for (const parent of ["projects", "recurrences", "habits", "savings_goals"] as const) {
      expect(NATURAL_KEYS[parent]).toBeUndefined();
    }
    expect(hasNaturalKey("journal_entries", { user_id: "u", date: "2026-01-01" })).toBe(true);
    expect(hasNaturalKey("tasks", { recurrence_id: null, due_date: "2026-01-01" })).toBe(false);
    expect(hasNaturalKey("tasks", { recurrence_id: "r", due_date: "2026-01-01" })).toBe(true);
    expect(hasNaturalKey("projects", { id: "p" })).toBe(false);
    // Every linked column named here belongs to a table that is restored.
    for (const table of Object.keys(FOREIGN_KEYS)) expect(RESTORE_TABLES).toContain(table);
  });
});

describe("chunk", () => {
  it("splits into batches and keeps every row", () => {
    const rows = Array.from({ length: 7 }, (_, i) => i);
    expect(chunk(rows, 3)).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe("isForeignBackup", () => {
  it("compares accounts loosely, trusts a file with none, and doubts when there is no email", () => {
    const file = sample();
    expect(isForeignBackup(file, "ME@example.com ")).toBe(false);
    expect(isForeignBackup(file, "other@example.com")).toBe(true);
    expect(isForeignBackup({ ...file, account: null }, "other@example.com")).toBe(false);
    expect(isForeignBackup(file, null)).toBe(true);
  });
});
