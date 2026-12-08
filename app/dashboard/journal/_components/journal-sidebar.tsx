import { Card, CardHeader, CardContent, Badge } from "@kwyw/kayv-glass-ui";
import { MOOD_META } from "@/lib/constants";
import { entryPreview } from "@/lib/journal";
import type { JournalMarker } from "@/lib/journal-markers";
import { EmptyState } from "@/components/ui/empty-state";
import { JournalCalendar } from "./journal-calendar";
import type { JournalEntry } from "@/lib/types";

type JournalSidebarProps = {
  /** `YYYY-MM-DD` of the day open in the editor. */
  selectedDate: string;
  onDateChange: (date: string) => void;
  viewYear: number;
  viewMonth: number;
  onViewChange: (year: number, month: number) => void;
  markers: Record<string, JournalMarker>;
  markersLoading?: boolean;
  recentEntries: JournalEntry[];
  className?: string;
};

/** Left rail: the date picker with written days marked, plus the latest entries. */
export function JournalSidebar({
  selectedDate,
  onDateChange,
  viewYear,
  viewMonth,
  onViewChange,
  markers,
  markersLoading = false,
  recentEntries,
  className = "",
}: JournalSidebarProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      <Card variant="elevated">
        <CardHeader title="Write about another day" description="Dotted days have an entry; the colour is the mood." />
        <CardContent>
          <JournalCalendar
            viewYear={viewYear}
            viewMonth={viewMonth}
            onViewChange={onViewChange}
            selectedDate={selectedDate}
            onSelect={onDateChange}
            markers={markers}
            loading={markersLoading}
          />
        </CardContent>
      </Card>

      <Card variant="elevated">
        <CardHeader title="Recent entries" />
        <CardContent>
          {recentEntries.length === 0 ? (
            <EmptyState padding="sm">No entries yet.</EmptyState>
          ) : (
            <div className="space-y-2">
              {recentEntries.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => onDateChange(entry.date)}
                  className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/10 transition-colors text-left"
                >
                  <span className="text-slate-200 text-sm font-medium w-20 shrink-0">{entry.date}</span>
                  {entry.mood && (
                    <Badge variant={MOOD_META[entry.mood].variant} size="sm">
                      {entry.mood}
                    </Badge>
                  )}
                  <span className="text-slate-400 text-xs truncate flex-1">{entryPreview(entry)}</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
