"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJournalEntriesInRange } from "@/lib/api/journal";
import { journalMarkers, markerFor, monthBounds, type JournalMarker } from "@/lib/journal-markers";
import { monthPrefix } from "@/lib/date";
import type { JournalEntry } from "@/lib/types";

/**
 * Which days have a journal entry, for the month on screen. Months fetched
 * this visit are kept, so flipping back is instant; a month whose read failed
 * is not, so it is tried again. A save or delete on the page updates one day
 * in place, and a fetch still in flight for that month cannot undo it.
 */
export function useJournalMarkers(viewYear: number, viewMonth: number) {
  const [markers, setMarkers] = useState<Record<string, JournalMarker>>({});
  const [loading, setLoading] = useState(false);
  const fetched = useRef(new Set<string>());
  // Day edits made while that month's rows were still on their way.
  const pending = useRef(new Map<string, JournalMarker | null>());

  useEffect(() => {
    const prefix = monthPrefix(viewYear, viewMonth);
    if (fetched.current.has(prefix)) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const { from, to } = monthBounds(viewYear, viewMonth);
    fetchJournalEntriesInRange(from, to).then((rows) => {
      if (cancelled) return;
      setLoading(false);
      if (!rows) return;
      fetched.current.add(prefix);
      setMarkers((prev) => {
        const next = { ...prev, ...journalMarkers(rows) };
        for (const [date, marker] of pending.current) {
          if (!date.startsWith(prefix)) continue;
          if (marker) next[date] = marker;
          else delete next[date];
          pending.current.delete(date);
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [viewYear, viewMonth]);

  /** Reflects a saved or deleted entry for one day without a refetch. */
  const setDay = useCallback((date: string, entry: JournalEntry | null) => {
    const marker = markerFor(entry);
    if (!fetched.current.has(date.slice(0, 7))) pending.current.set(date, marker);
    setMarkers((prev) => {
      const next = { ...prev };
      if (marker) next[date] = marker;
      else delete next[date];
      return next;
    });
  }, []);

  return { markers, loading, setDay };
}
