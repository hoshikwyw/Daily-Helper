"use client";

import { useEffect, useState } from "react";
import { todayISO } from "@/lib/date";

/**
 * Today's `YYYY-MM-DD`, or null before the page has mounted. Null during
 * prerender keeps the build machine's date out of the static HTML; after
 * mount the value follows the clock across midnight and when the app comes
 * back to the foreground, so "Today" headings never go stale.
 */
export function useToday(): string | null {
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setToday(todayISO());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return today;
}
