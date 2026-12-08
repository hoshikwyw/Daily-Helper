import type { JournalEntry } from "@/lib/types";

// A one-topic event bus for "a record was added from somewhere else". Quick
// capture can create a task, a money entry, or a journal note from any page;
// the page showing that kind of data re-reads instead of waiting for a reload.

export type DataEvent =
  | { kind: "tasks" }
  | { kind: "expenses" }
  /** A note joined a day's entry; `note` is the text added, so an open draft can take it too. */
  | { kind: "journal"; entry: JournalEntry; note: string };

export type DataKind = DataEvent["kind"];

type Listener = (event: DataEvent) => void;

const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChanged(event: DataEvent): void {
  for (const listener of listeners) listener(event);
}
