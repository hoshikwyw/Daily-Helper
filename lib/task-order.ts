import { addDays, formatDayLabel, formatFullDayLabel } from "@/lib/date";
import type { Task, TaskPriority } from "@/lib/types";

// How the task list is ordered and grouped. Pure: the page passes today's
// date in, so the order is the same on every device and in every test.

/** Higher first. */
const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/**
 * Open tasks by when they are due: the nearest date first, overdue ones
 * naturally at the top, then the ones with no date at all. Within a day the
 * most urgent leads; ties go to the newest. Done tasks come last, most
 * recently finished first, so the list reads top to bottom as "what next".
 */
export function sortTasks(tasks: Task[]): Task[] {
  const open = tasks.filter((t) => t.status !== "done").sort(compareOpen);
  const done = tasks.filter((t) => t.status === "done").sort(compareDone);
  return [...open, ...done];
}

/** Most recently finished first; tasks with no finish time recorded come after, by last edit. */
function compareDone(a: Task, b: Task): number {
  if (a.completed_at && b.completed_at) return b.completed_at.localeCompare(a.completed_at);
  if (a.completed_at) return -1;
  if (b.completed_at) return 1;
  return b.updated_at.localeCompare(a.updated_at);
}

/** The prompt for an empty tab while the list is narrowed to one day. */
export function emptyLabelForDay(tab: "all" | Task["status"]): string {
  return tab === "done" ? "Nothing finished on this day." : "Nothing to do on this day.";
}

function compareOpen(a: Task, b: Task): number {
  if (a.due_date !== b.due_date) {
    if (a.due_date === null) return 1;
    if (b.due_date === null) return -1;
    return a.due_date.localeCompare(b.due_date);
  }
  const rank = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (rank !== 0) return rank;
  return b.created_at.localeCompare(a.created_at);
}

export type TaskGroup = {
  key: string;
  /** "Overdue", "Today", "Tomorrow", "Thursday, December 11", "No date", "Done". */
  label: string;
  tasks: Task[];
};

/** The heading a due date gets, relative to today. */
export function dueLabel(due: string, todayISO: string): string {
  if (due < todayISO) return "Overdue";
  if (due === todayISO) return "Today";
  if (due === addDays(todayISO, 1)) return "Tomorrow";
  return due.slice(0, 4) === todayISO.slice(0, 4) ? formatDayLabel(due) : formatFullDayLabel(due);
}

/**
 * The sorted list cut into sections by due date, overdue tasks gathered
 * under one heading, undated open tasks under "No date", done tasks under
 * "Done". Sections keep the sort order; empty ones are not returned.
 */
export function groupByDue(sorted: Task[], todayISO: string): TaskGroup[] {
  const groups: TaskGroup[] = [];
  const push = (key: string, label: string, task: Task) => {
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.tasks.push(task);
    else groups.push({ key, label, tasks: [task] });
  };
  for (const task of sorted) {
    if (task.status === "done") push("done", "Done", task);
    else if (task.due_date === null) push("none", "No date", task);
    else if (task.due_date < todayISO) push("overdue", "Overdue", task);
    else push(task.due_date, dueLabel(task.due_date, todayISO), task);
  }
  return groups;
}

export type TaskDayActivity = {
  /** Tasks still to do or in progress, due that day. */
  open: number;
  done: number;
};

/** Which days have tasks due, keyed `YYYY-MM-DD`; days with none are absent. */
export function taskDayActivity(tasks: Task[]): Record<string, TaskDayActivity> {
  const byDay: Record<string, TaskDayActivity> = {};
  for (const task of tasks) {
    if (!task.due_date) continue;
    const day = (byDay[task.due_date] ??= { open: 0, done: 0 });
    if (task.status === "done") day.done += 1;
    else day.open += 1;
  }
  return byDay;
}

/** Tasks due on one day. */
export function filterByDueDate(tasks: Task[], date: string): Task[] {
  return tasks.filter((t) => t.due_date === date);
}
