import { Card, CardContent } from "@kwyw/kayv-glass-ui";
import { SkeletonList } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { groupByDue } from "@/lib/task-order";
import { TaskRow } from "./task-row";
import type { Task, TaskStatus } from "@/lib/types";

type TaskListProps = {
  loading: boolean;
  /** Already in display order (see `sortTasks`). */
  tasks: Task[];
  /** Shown in place of the list when `tasks` is empty. */
  emptyLabel: string;
  /**
   * `YYYY-MM-DD` of today. When given, the list is cut into sections by due
   * date (Overdue, Today, Tomorrow, …); without it, one flat list, for a view
   * already narrowed to a single day.
   */
  groupFrom?: string | null;
  projectName: (id: string | null) => string | null;
  onOpen: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
};

export function TaskList({ loading, tasks, emptyLabel, groupFrom = null, projectName, onOpen, onStatusChange }: TaskListProps) {
  const row = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      projectName={projectName(task.project_id)}
      onOpen={onOpen}
      onStatusChange={onStatusChange}
    />
  );
  return (
    <Card variant="elevated">
      <CardContent>
        {loading ? (
          <SkeletonList count={4} rowClassName="h-14" className="space-y-3 pt-4" />
        ) : tasks.length === 0 ? (
          <EmptyState>{emptyLabel}</EmptyState>
        ) : groupFrom ? (
          <div className="space-y-5 pt-2">
            {groupByDue(tasks, groupFrom).map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h3
                  className={`mb-2 text-xs font-medium uppercase tracking-wide ${
                    group.key === "overdue" ? "text-rose-400" : "text-slate-400"
                  }`}
                >
                  {group.label}
                  <span className="ml-1.5 normal-case tracking-normal text-slate-500">{group.tasks.length}</span>
                </h3>
                <div className="space-y-2">{group.tasks.map(row)}</div>
              </section>
            ))}
          </div>
        ) : (
          <div className="space-y-2 pt-2">{tasks.map(row)}</div>
        )}
      </CardContent>
    </Card>
  );
}
