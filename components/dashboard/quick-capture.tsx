"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Button, Input, Modal, ModalBody, ModalFooter, ModalHeader } from "@kwyw/kayv-glass-ui";
import { toast } from "@/lib/toast";
import { ModalForm } from "@/components/ui/modal-form";
import { NativeSelect } from "@/components/ui/native-select";
import { TextArea } from "@/components/ui/text-area";
import { FormLabel } from "@/components/ui/label";
import { AddEntryModal } from "@/app/dashboard/expenses/_components/add-entry-modal";
import { useCreateEntry } from "@/hooks/use-create-entry";
import { useExpenseCategories } from "@/hooks/use-expense-categories";
import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { appendJournalContent, getJournalEntry, saveJournalEntry } from "@/lib/api/journal";
import { createTask } from "@/lib/api/tasks";
import { TASK_PRIORITY_OPTIONS } from "@/lib/constants";
import { emitDataChanged } from "@/lib/data-events";
import { todayISO } from "@/lib/date";
import { DUE_CHOICES, appendNote, dueDateFor, type DueChoice } from "@/lib/quick-capture";
import type { TaskPriority } from "@/lib/types";

// One button on every page: add a task, a money entry, or a line in today's
// journal without going to that page first. Each form is the smallest that
// still saves a complete record; the full pages stay the place for detail.

type Kind = "task" | "money" | "note";

const CHOICES: { kind: Kind; label: string; icon: string }[] = [
  { kind: "task", label: "Task", icon: "✅" },
  { kind: "money", label: "Money entry", icon: "💰" },
  { kind: "note", label: "Journal note", icon: "📓" },
];

export function QuickCapture() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState<Kind | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // The shell outlives the page, so an open menu would follow a navigation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuOpen(false);
  }, [pathname]);

  // Keyboard: focus lands on the first choice; Escape closes and returns it.
  useEffect(() => {
    if (!menuOpen) return;
    firstItem.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      trigger.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  function choose(kind: Kind) {
    setMenuOpen(false);
    setOpen(kind);
  }

  return (
    <>
      {/* Above the bottom nav on a phone, in the corner on a wide screen. While
          the choices are out, the whole block rises above the nav so a tap
          anywhere else only closes them. */}
      <div
        className={`fixed right-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6 ${
          menuOpen ? "z-50" : "z-30"
        }`}
      >
        {menuOpen && (
          <>
            <button
              type="button"
              aria-label="Close quick add"
              tabIndex={-1}
              className="fixed inset-0 cursor-default bg-black/30"
              onClick={() => setMenuOpen(false)}
            />
            <ul id="quick-add-choices" aria-label="Quick add" className="absolute bottom-16 right-0 flex flex-col items-end gap-2">
              {CHOICES.map((c, i) => (
                <li key={c.kind}>
                  <button
                    type="button"
                    ref={i === 0 ? firstItem : undefined}
                    onClick={() => choose(c.kind)}
                    className="flex h-11 items-center gap-3 rounded-full border border-white/15 bg-slate-900/90 px-4 text-sm text-slate-100 shadow-lg backdrop-blur hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <span>{c.label}</span>
                    <span role="img" aria-hidden className="text-base leading-none">
                      {c.icon}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <button
          ref={trigger}
          type="button"
          aria-label="Quick add"
          aria-expanded={menuOpen}
          aria-controls="quick-add-choices"
          onClick={() => setMenuOpen((v) => !v)}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-kv-500 text-3xl leading-none text-white shadow-xl transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <span aria-hidden className={`block transition-transform ${menuOpen ? "rotate-45" : ""}`}>
            +
          </span>
        </button>
      </div>

      <QuickTaskModal open={open === "task"} onClose={() => setOpen(null)} />
      <QuickNoteModal open={open === "note"} onClose={() => setOpen(null)} />
      {/* Mounted only while open: its hooks read categories and goals. */}
      {open === "money" && <QuickMoney onClose={() => setOpen(null)} />}
    </>
  );
}

function QuickTaskModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<DueChoice>("today");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const created = await createTask({ title: trimmed, priority, due_date: dueDateFor(due, todayISO()) });
    setSaving(false);
    if (!created) return;
    toast({ title: "Task added", description: trimmed, variant: "success" });
    emitDataChanged({ kind: "tasks" });
    setTitle("");
    setDue("today");
    setPriority("medium");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <ModalHeader>Quick task</ModalHeader>
      <ModalForm onSubmit={handleSubmit}>
        <ModalBody>
          <div className="space-y-4">
            <Input
              label="What needs doing"
              placeholder="Call the dentist"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
            <div>
              <FormLabel>Due</FormLabel>
              <div role="group" aria-label="Due" className="flex flex-wrap gap-2">
                {DUE_CHOICES.map((c) => {
                  const active = c.value === due;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDue(c.value)}
                      className={`min-h-11 rounded-xl border px-4 text-sm transition-colors ${
                        active
                          ? "border-kv-500 bg-kv-500/15 text-white"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <NativeSelect
              label="Priority"
              value={priority}
              onChange={(v) => setPriority(v as TaskPriority)}
              options={TASK_PRIORITY_OPTIONS}
            />
            <p className="text-xs text-slate-400">Project, notes, and repeats are on the Tasks page.</p>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={saving || !title.trim()}>
            {saving ? "Saving…" : "Add task"}
          </Button>
        </ModalFooter>
      </ModalForm>
    </Modal>
  );
}

function QuickNoteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const today = todayISO();
    const existing = await getJournalEntry(today);
    // Only the text column is written on an existing day, so a mood set
    // meanwhile on the Today page is not overwritten with a stale copy.
    const saved = existing
      ? await appendJournalContent(existing.id, appendNote(existing.content, trimmed))
      : await saveJournalEntry(null, { date: today, content: trimmed, mood: null, highlights: [] });
    setSaving(false);
    if (!saved) return;
    toast({ title: existing ? "Added to today's journal" : "Today's journal started", variant: "success" });
    emitDataChanged({ kind: "journal", entry: saved, note: trimmed });
    setNote("");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <ModalHeader>Quick note</ModalHeader>
      <ModalForm onSubmit={handleSubmit}>
        <ModalBody>
          <div className="space-y-3">
            <TextArea
              label="Add to today's journal"
              value={note}
              onChange={setNote}
              rows={4}
              placeholder="A thought, a moment, something to remember…"
            />
            <p className="text-xs text-slate-400">Goes under what you have already written today.</p>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={saving || !note.trim()}>
            {saving ? "Saving…" : "Add note"}
          </Button>
        </ModalFooter>
      </ModalForm>
    </Modal>
  );
}

/** The Money page's own entry form, fed the same way it is there. */
function QuickMoney({ onClose }: { onClose: () => void }) {
  const { allCategories } = useExpenseCategories();
  const savings = useSavingsGoals();
  const createEntry = useCreateEntry();

  return (
    <AddEntryModal
      open
      onClose={onClose}
      categories={allCategories}
      goals={savings.goals}
      goalsReady={savings.status === "ready"}
      onSubmit={async (values, repeat) => {
        const result = await createEntry(values, repeat);
        if (result.ok) emitDataChanged({ kind: "expenses" });
        return result.ok;
      }}
      onUpdate={async () => false}
    />
  );
}
