import { daysInMonth, monthGrid, monthPrefix, todayISO } from "@/lib/date";
import { MONTHS } from "@/lib/expenses";
import type { TaskDayActivity } from "@/lib/task-order";
import { plural } from "@/lib/text";
import { JumpButton, PickerHeader, tileClass } from "@/components/ui/picker-chrome";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

type TaskCalendarProps = {
  viewYear: number;
  viewMonth: number;
  onViewChange: (year: number, month: number) => void;
  /** `YYYY-MM-DD` the list is filtered to, or null for every task. */
  selectedDate: string | null;
  onSelect: (date: string | null) => void;
  /** Which days have tasks due, from `taskDayActivity`. */
  activity: Record<string, TaskDayActivity>;
};

function describe(iso: string, day: TaskDayActivity | undefined): string {
  if (!day) return `${iso}, nothing due`;
  const parts = [];
  if (day.open) parts.push(`${plural(day.open, "task", "tasks")} to do`);
  if (day.done) parts.push(`${day.done} done`);
  return `${iso}, ${parts.join(", ")}`;
}

/**
 * A mini month calendar of due dates. A day with open tasks carries a blue
 * dot, a day where everything is done a grey one; tapping a day narrows the
 * list to it and tapping it again shows everything. Hand rolled like the
 * Money and Journal calendars so the page controls the month on screen.
 */
export function TaskCalendar({ viewYear, viewMonth, onViewChange, selectedDate, onSelect, activity }: TaskCalendarProps) {
  const rows = monthGrid(viewYear, viewMonth);
  const today = todayISO();
  const prefix = monthPrefix(viewYear, viewMonth);
  const showingToday = today.startsWith(prefix);
  const dueDays = Object.keys(activity).filter((d) => d.startsWith(prefix)).length;

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    onViewChange(next.getFullYear(), next.getMonth());
  }

  function jumpToToday() {
    const now = new Date();
    onViewChange(now.getFullYear(), now.getMonth());
  }

  return (
    <div className="space-y-3">
      <PickerHeader
        title={`${MONTHS[viewMonth]} ${viewYear}`}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
        unit="month"
      />

      <div className="grid grid-cols-7 gap-1" role="group" aria-label={`${MONTHS[viewMonth]} ${viewYear}`}>
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-center text-[11px] font-medium uppercase tracking-wide text-slate-500 pb-1">
            {day}
          </div>
        ))}
        {rows.flat().map((iso, i) => {
          if (!iso) return <div key={`pad-${i}`} aria-hidden="true" />;
          const day = activity[iso];
          const isSelected = iso === selectedDate;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelect(isSelected ? null : iso)}
              aria-label={describe(iso, day)}
              aria-pressed={isSelected}
              className={`relative h-10 sm:h-11 ${tileClass(isSelected, Boolean(day), iso === today)}`}
            >
              <span className="leading-none">{Number(iso.slice(-2))}</span>
              <span className="flex h-1.5 items-center gap-0.5 mt-1">
                {day && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-white" : day.open > 0 ? "bg-kv-400" : "bg-slate-400"
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-x-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-kv-400" /> To do
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> All done
        </span>
        <span className="ml-auto tabular-nums">
          {dueDays} of {daysInMonth(viewYear, viewMonth)} days
        </span>
      </div>

      {selectedDate && <JumpButton onClick={() => onSelect(null)}>Show every task</JumpButton>}
      {!selectedDate && !showingToday && <JumpButton onClick={jumpToToday}>Back to today</JumpButton>}
    </div>
  );
}
