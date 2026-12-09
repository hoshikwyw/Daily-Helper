"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatDate, fromISODate } from "@/lib/date";
import type { TaskDayActivity } from "@/lib/task-order";
import { TaskCalendar } from "./task-calendar";

type DateFilterFieldProps = {
  /** `YYYY-MM-DD` the list is narrowed to, or null for every task. */
  value: string | null;
  onChange: (date: string | null) => void;
  /** Which days have tasks due, for the dots in the calendar. */
  activity: Record<string, TaskDayActivity>;
  /** `YYYY-MM-DD` of today; the calendar opens on its month when nothing is picked. */
  today: string;
};

/**
 * A small field above the list: "Any date" until a day is picked, then the
 * day with a clear button. Tapping it opens the month calendar in a popup
 * anchored underneath; picking a day closes it. Escape or a tap outside
 * closes it too.
 */
export function DateFilterField({ value, onChange, activity, today }: DateFilterFieldProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => monthOf(value ?? today));
  const trigger = useRef<HTMLButtonElement>(null);
  const popupId = useId();

  function monthOf(iso: string) {
    const d = fromISODate(iso);
    return { year: d.getFullYear(), month: d.getMonth() };
  }

  function show() {
    // Each opening starts on the picked day's month, or this month.
    setView(monthOf(value ?? today));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function pick(date: string | null) {
    onChange(date);
    setOpen(false);
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <button
          ref={trigger}
          type="button"
          onClick={() => (open ? close() : show())}
          aria-expanded={open}
          aria-controls={popupId}
          aria-label={value ? `Showing tasks due ${formatDate(value)}. Change the day` : "Filter tasks by due date"}
          className={`flex h-10 min-w-0 items-center gap-2 rounded-lg border px-3 text-sm transition-colors ${
            value
              ? "border-kv-500/60 bg-kv-500/15 text-white"
              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
          }`}
        >
          <span role="img" aria-hidden className="text-base leading-none">
            📅
          </span>
          <span className="truncate">{value ? formatDate(value) : "Any date"}</span>
          <span aria-hidden className="text-slate-500">
            ▾
          </span>
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Show every task"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-xl leading-none text-slate-400 hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        )}
      </div>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close the calendar"
            tabIndex={-1}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            id={popupId}
            role="dialog"
            aria-label="Pick a due date"
            className="absolute left-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-white/10 bg-slate-900/95 p-3 shadow-2xl backdrop-blur"
          >
            <TaskCalendar
              viewYear={view.year}
              viewMonth={view.month}
              onViewChange={(year, month) => setView({ year, month })}
              selectedDate={value}
              onSelect={pick}
              activity={activity}
            />
          </div>
        </>
      )}
    </div>
  );
}
