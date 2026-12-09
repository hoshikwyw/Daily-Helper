import { describe, expect, it } from "vitest";
import { dueLabel, emptyLabelForDay, filterByDueDate, groupByDue, sortTasks, taskDayActivity } from "@/lib/task-order";
import type { Task } from "@/lib/types";

const TODAY = "2026-12-09";

let seq = 0;
function task(patch: Partial<Task>): Task {
  seq += 1;
  return {
    id: `t${seq}`,
    user_id: "u",
    title: `Task ${seq}`,
    description: null,
    status: "todo",
    priority: "medium",
    project_id: null,
    due_date: null,
    completed_at: null,
    recurrence_id: null,
    created_at: `2026-12-01T00:00:${String(seq).padStart(2, "0")}Z`,
    updated_at: `2026-12-01T00:00:${String(seq).padStart(2, "0")}Z`,
    ...patch,
  };
}

describe("sortTasks", () => {
  it("puts the nearest due date first, undated open tasks after, done tasks last", () => {
    const sorted = sortTasks([
      task({ id: "none", due_date: null }),
      task({ id: "later", due_date: "2026-12-20" }),
      task({ id: "done", status: "done", due_date: "2026-12-02", completed_at: "2026-12-02T10:00:00Z" }),
      task({ id: "overdue", due_date: "2026-12-01" }),
      task({ id: "today", due_date: TODAY }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(["overdue", "today", "later", "none", "done"]);
  });

  it("orders a single day by priority, then newest first", () => {
    const sorted = sortTasks([
      task({ id: "low-old", due_date: TODAY, priority: "low" }),
      task({ id: "urgent", due_date: TODAY, priority: "urgent" }),
      task({ id: "med-old", due_date: TODAY, priority: "medium" }),
      task({ id: "med-new", due_date: TODAY, priority: "medium" }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(["urgent", "med-new", "med-old", "low-old"]);
  });

  it("shows the most recently finished task first, with unstamped ones after", () => {
    const sorted = sortTasks([
      task({ id: "old-done", status: "done", completed_at: "2026-12-01T09:00:00Z" }),
      task({ id: "new-done", status: "done", completed_at: "2026-12-08T09:00:00Z" }),
      task({ id: "no-stamp", status: "done", completed_at: null, updated_at: "2026-12-09T09:00:00Z" }),
      task({ id: "no-stamp-old", status: "done", completed_at: null, updated_at: "2026-12-02T09:00:00Z" }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(["new-done", "old-done", "no-stamp", "no-stamp-old"]);
    expect(emptyLabelForDay("done")).toMatch(/finished/);
    expect(emptyLabelForDay("todo")).toMatch(/to do/);
  });
});

describe("dueLabel and groupByDue", () => {
  it("names days relative to today and keeps the sort order inside each group", () => {
    expect(dueLabel("2026-12-01", TODAY)).toBe("Overdue");
    expect(dueLabel(TODAY, TODAY)).toBe("Today");
    expect(dueLabel("2026-12-10", TODAY)).toBe("Tomorrow");
    expect(dueLabel("2027-01-05", TODAY)).toMatch(/2027/);
    expect(dueLabel("2026-12-20", TODAY)).not.toMatch(/2026/);

    const groups = groupByDue(
      sortTasks([
        task({ id: "a", due_date: "2026-12-01" }),
        task({ id: "b", due_date: "2026-12-03" }),
        task({ id: "c", due_date: TODAY }),
        task({ id: "d", due_date: null }),
        task({ id: "e", status: "done", completed_at: "2026-12-08T00:00:00Z" }),
      ]),
      TODAY
    );
    expect(groups.map((g) => [g.label, g.tasks.map((t) => t.id)])).toEqual([
      ["Overdue", ["a", "b"]],
      ["Today", ["c"]],
      ["No date", ["d"]],
      ["Done", ["e"]],
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(groupByDue([], TODAY)).toEqual([]);
  });
});

describe("taskDayActivity and filterByDueDate", () => {
  it("counts open and done per day and ignores undated tasks", () => {
    const tasks = [
      task({ due_date: TODAY }),
      task({ due_date: TODAY, status: "in_progress" }),
      task({ due_date: TODAY, status: "done" }),
      task({ due_date: null }),
    ];
    expect(taskDayActivity(tasks)).toEqual({ [TODAY]: { open: 2, done: 1 } });
    expect(filterByDueDate(tasks, TODAY)).toHaveLength(3);
    expect(filterByDueDate(tasks, "2026-12-10")).toHaveLength(0);
  });
});
