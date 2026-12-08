import type { JournalEntry, Mood } from "@/lib/types";

// What the journal calendar marks on each day: whether anything was written
// and the mood, if one was picked. Pure; the page feeds it the month's rows.

export type JournalMarker = {
  mood: Mood | null;
  /** True when the day has text or highlights, not only a mood. */
  written: boolean;
};

/** One marker per date, keyed `YYYY-MM-DD`. Days without an entry are absent. */
export function journalMarkers(entries: Pick<JournalEntry, "date" | "mood" | "content" | "highlights">[]) {
  const markers: Record<string, JournalMarker> = {};
  for (const e of entries) {
    const marker = markerFor(e);
    if (marker) markers[e.date] = marker;
  }
  return markers;
}

/** The marker one entry earns; null for a deleted or empty day. */
export function markerFor(entry: Pick<JournalEntry, "mood" | "content" | "highlights"> | null): JournalMarker | null {
  if (!entry) return null;
  const written = entry.content.trim().length > 0 || (entry.highlights?.length ?? 0) > 0;
  if (!written && !entry.mood) return null;
  return { mood: entry.mood ?? null, written };
}

/** How many days of one month were written (a mood alone does not count). `prefix` is `YYYY-MM`. */
export function countWrittenDays(markers: Record<string, JournalMarker>, prefix: string): number {
  return Object.entries(markers).filter(([day, m]) => day.startsWith(prefix) && m.written).length;
}

/** The first and last `YYYY-MM-DD` of a month, for one range query. */
export function monthBounds(year: number, month: number): { from: string; to: string } {
  const mm = String(month + 1).padStart(2, "0");
  const last = new Date(year, month + 1, 0).getDate();
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, "0")}` };
}
