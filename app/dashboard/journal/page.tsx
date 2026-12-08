"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "@kwyw/kayv-glass-ui";
import {
  deleteJournalEntry,
  getJournalEntry,
  listRecentJournalEntries,
  saveJournalEntry,
} from "@/lib/api/journal";
import {
  draftFromEntry,
  draftToPayload,
  emptyJournalDraft,
  isJournalDirty,
  type JournalDraft,
} from "@/lib/journal";
import { fromISODate, toISODate, todayISO } from "@/lib/date";
import { onDataChanged } from "@/lib/data-events";
import { useJournalMarkers } from "@/hooks/use-journal-markers";
import { appendNote } from "@/lib/quick-capture";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoader } from "@/components/ui/page-loader";
import { JournalSidebar } from "./_components/journal-sidebar";
import { JournalEditorCard } from "./_components/journal-editor-card";
import type { JournalEntry } from "@/lib/types";

/**
 * The day to open: a valid `?date=YYYY-MM-DD` link (from the weekly review),
 * otherwise today. Validated by round trip so "2026-13-45" cannot become an
 * Invalid Date that reaches the query or the editor.
 */
function startDate(linked: string | null): Date {
  if (linked && toISODate(fromISODate(linked)) === linked) return fromISODate(linked);
  return new Date();
}

function JournalEditor() {
  const linked = useSearchParams().get("date");
  const [selectedDate, setSelectedDate] = useState<Date>(() => startDate(linked));
  // The month the calendar shows; follows the selected day and flips on its own.
  const [view, setView] = useState(() => {
    const d = startDate(linked);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const { markers, loading: markersLoading, setDay } = useJournalMarkers(view.year, view.month);
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  // The editor's fields travel together, so one draft rather than three hooks.
  const [draft, setDraft] = useState<JournalDraft>(emptyJournalDraft);
  const [recentEntries, setRecentEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Each load takes a ticket; a response whose ticket is no longer current
  // belongs to a day the person has already left, and is dropped.
  const loadTicket = useRef(0);
  async function loadEntry(date: Date) {
    const mine = ++loadTicket.current;
    setLoading(true);
    const found = await getJournalEntry(toISODate(date));
    if (mine !== loadTicket.current) return;
    setEntry(found);
    setDraft(draftFromEntry(found));
    setLoading(false);
  }

  async function loadRecent() {
    setRecentEntries(await listRecentJournalEntries());
  }

  // Runs on mount and again when the link changes, including a soft
  // navigation back to the plain Journal entry, which returns to today.
  useEffect(() => {
    const start = startDate(linked);
    /* eslint-disable react-hooks/set-state-in-effect -- seed from the URL, then fetch */
    setSelectedDate(start);
    setView({ year: start.getFullYear(), month: start.getMonth() });
    loadEntry(start);
    /* eslint-enable react-hooks/set-state-in-effect */
    loadRecent();
  }, [linked]);

  // A quick note lands in a day's entry. The recent list follows; the editor
  // follows only when that day is on screen, and typing in progress is kept:
  // the note joins the draft under it, exactly as it joined the saved text.
  useEffect(() => {
    return onDataChanged((event) => {
      if (event.kind !== "journal") return;
      loadRecent();
      setDay(event.entry.date, event.entry);
      if (event.entry.date !== toISODate(selectedDate)) return;
      const dirty = isJournalDirty(entry, draft);
      setEntry(event.entry);
      setDraft(dirty ? { ...draft, content: appendNote(draft.content, event.note) } : draftFromEntry(event.entry));
    });
     
  }, [selectedDate, entry, draft, setDay]);

  function handleDateChange(date: Date) {
    setSelectedDate(date);
    setView({ year: date.getFullYear(), month: date.getMonth() });
    loadEntry(date);
  }

  function patchDraft(patch: Partial<JournalDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  async function handleSave() {
    setSaving(true);
    const saved = await saveJournalEntry(
      entry?.id ?? null,
      draftToPayload(draft, toISODate(selectedDate))
    );
    setSaving(false);
    if (!saved) return;
    setEntry(saved);
    setDay(saved.date, saved);
    toast({ title: "Journal saved", variant: "success" });
    loadRecent();
  }

  async function handleDelete() {
    if (!entry) return;
    setDeleting(true);
    const ok = await deleteJournalEntry(entry.id);
    setDeleting(false);
    if (!ok) return;
    // Reset the editor back to a fresh entry for the same date.
    setEntry(null);
    setDraft(emptyJournalDraft());
    setDay(toISODate(selectedDate), null);
    toast({ title: "Entry deleted", variant: "warning" });
    loadRecent();
  }

  return (
    <PageContainer>
      <PageHeader
        breadcrumb={[{ label: "Today", href: "/dashboard" }, { label: "Journal" }]}
        title="Daily Journal"
        subtitle="Tap a mood, write a line or two. That's it."
      />

      <div className="relative grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* The editor leads on mobile — opening the journal should show a
            place to write, not a date picker. */}
        <JournalSidebar
          selectedDate={toISODate(selectedDate)}
          onDateChange={(iso) => handleDateChange(fromISODate(iso))}
          viewYear={view.year}
          viewMonth={view.month}
          onViewChange={(year, month) => setView({ year, month })}
          markers={markers}
          markersLoading={markersLoading}
          recentEntries={recentEntries}
          className="order-2 lg:order-1"
        />

        <JournalEditorCard
          className="order-1 lg:order-2"
          selectedDate={selectedDate}
          isToday={toISODate(selectedDate) === todayISO()}
          entry={entry}
          draft={draft}
          onChange={patchDraft}
          dirty={isJournalDirty(entry, draft)}
          loading={loading}
          saving={saving}
          deleting={deleting}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      </div>
    </PageContainer>
  );
}

// useSearchParams needs a Suspense boundary in the static export, the same
// way the project detail page reads its `?id=`.
export default function JournalPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <JournalEditor />
    </Suspense>
  );
}
