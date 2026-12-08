import { addDays } from "@/lib/date";

// Pure rules for the quick capture button: what a two-tap task is due, and
// how a quick note joins the day's journal entry.

export type DueChoice = "today" | "tomorrow" | "none";

export const DUE_CHOICES: { value: DueChoice; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "none", label: "No date" },
];

/** The `YYYY-MM-DD` a quick task is due, or null for none. */
export function dueDateFor(choice: DueChoice, todayISO: string): string | null {
  switch (choice) {
    case "today":
      return todayISO;
    case "tomorrow":
      return addDays(todayISO, 1);
    case "none":
      return null;
  }
}

/**
 * A note appended to what the day already holds, separated by a blank line.
 * Whitespace around the note is dropped; an empty note changes nothing.
 */
export function appendNote(existing: string, note: string): string {
  const trimmed = note.trim();
  if (!trimmed) return existing;
  const base = existing.trimEnd();
  return base ? `${base}\n\n${trimmed}` : trimmed;
}
