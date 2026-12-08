import { daysInMonth, monthGrid, monthPrefix, todayISO } from "@/lib/date";
import { MONTHS } from "@/lib/expenses";
import { MOOD_META } from "@/lib/constants";
import { countWrittenDays, type JournalMarker } from "@/lib/journal-markers";
import { plural } from "@/lib/text";
import { JumpButton, PickerHeader, tileClass } from "@/components/ui/picker-chrome";
import type { Mood } from "@/lib/types";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// The dot under a day: the mood's colour when one was picked, a quiet grey
// when the day was written without one.
const MOOD_DOT: Record<Mood, string> = {
  great: "bg-emerald-400",
  good: "bg-sky-400",
  okay: "bg-amber-400",
  bad: "bg-orange-400",
  terrible: "bg-rose-400",
};
const WRITTEN_DOT = "bg-slate-400";

type JournalCalendarProps = {
  viewYear: number;
  viewMonth: number;
  onViewChange: (year: number, month: number) => void;
  /** `YYYY-MM-DD` of the day open in the editor. */
  selectedDate: string;
  onSelect: (date: string) => void;
  markers: Record<string, JournalMarker>;
  loading?: boolean;
};

function describe(iso: string, marker: JournalMarker | undefined): string {
  if (!marker) return `${iso}, nothing written`;
  const mood = marker.mood ? `, feeling ${MOOD_META[marker.mood].label.toLowerCase()}` : "";
  return marker.written ? `${iso}, written${mood}` : `${iso}, mood only${mood}`;
}

/**
 * A mini month calendar that shows which days have a journal entry. Hand
 * rolled like the Money calendar, for the same reason: the library one keeps
 * its visible month private, so the page could never fetch that month's
 * entries to mark the days.
 */
export function JournalCalendar({
  viewYear,
  viewMonth,
  onViewChange,
  selectedDate,
  onSelect,
  markers,
  loading = false,
}: JournalCalendarProps) {
  const rows = monthGrid(viewYear, viewMonth);
  const today = todayISO();
  const prefix = monthPrefix(viewYear, viewMonth);
  const written = countWrittenDays(markers, prefix);
  const showingToday = today.startsWith(prefix);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    onViewChange(next.getFullYear(), next.getMonth());
  }

  function jumpToToday() {
    const now = new Date();
    onViewChange(now.getFullYear(), now.getMonth());
    onSelect(today);
  }

  return (
    <div className="space-y-3">
      <PickerHeader
        title={`${MONTHS[viewMonth]} ${viewYear}`}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
        unit="month"
      />

      <div
        className={`grid grid-cols-7 gap-1 transition-opacity ${loading ? "opacity-50" : ""}`}
        role="group"
        aria-label={`${MONTHS[viewMonth]} ${viewYear}`}
      >
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-center text-[11px] font-medium uppercase tracking-wide text-slate-500 pb-1">
            {day}
          </div>
        ))}

        {rows.flat().map((iso, i) => {
          if (!iso) return <div key={`pad-${i}`} aria-hidden="true" />;
          const marker = markers[iso];
          const isSelected = iso === selectedDate;
          const dot = marker ? (marker.mood ? MOOD_DOT[marker.mood] : WRITTEN_DOT) : null;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelect(iso)}
              aria-label={describe(iso, marker)}
              aria-pressed={isSelected}
              className={`relative h-10 sm:h-11 ${tileClass(isSelected, Boolean(marker), iso === today)}`}
            >
              <span className="leading-none">{Number(iso.slice(-2))}</span>
              <span className="flex h-1.5 items-center mt-1">
                {dot && <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? "bg-white" : dot}`} />}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-400 text-right tabular-nums">
        {plural(written, "day", "days")} of {daysInMonth(viewYear, viewMonth)} written
      </p>

      {!showingToday && <JumpButton onClick={jumpToToday}>Back to today</JumpButton>}
    </div>
  );
}
