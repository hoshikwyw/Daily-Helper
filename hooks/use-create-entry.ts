"use client";

import { useCallback } from "react";
import { toast } from "@kwyw/kayv-glass-ui";
import { createExpense, type NewExpense } from "@/lib/api/expenses";
import { createRecurrence } from "@/lib/api/recurrences";
import { announceGoalReached } from "@/lib/api/savings-goals";
import { describeSchedule, firstOccurrence, type Schedule } from "@/lib/recurrence";
import { useRecurrenceSync } from "@/components/recurrence-sync";
import type { Expense } from "@/lib/types";

export type CreateEntryResult =
  /** A one-off entry was saved. */
  | { ok: true; entry: Expense }
  /** A repeating rule was set up; the sync has already made its entries. */
  | { ok: true; entry: null }
  | { ok: false };

/**
 * Saves what the entry form produces: a money entry, or a repeating rule
 * when a repeat was picked. Shared by the Money page and quick capture so
 * the repeat branch, with its sync and its toast, exists once.
 */
export function useCreateEntry() {
  const { sync } = useRecurrenceSync();
  return useCallback(
    async (values: NewExpense, repeat: Schedule | null): Promise<CreateEntryResult> => {
      if (repeat) {
        // The rule is the record; the sync creates the entry itself (and any
        // missed ones, when the date is in the past) and refetches the year.
        const rule = await createRecurrence({
          target: "expense",
          ...repeat,
          next_due: firstOccurrence(repeat),
          kind: values.kind,
          amount: values.amount,
          category: values.category,
          description: values.description ?? null,
        });
        if (!rule) return { ok: false };
        await sync();
        toast({ title: "Repeat set up", description: describeSchedule(rule), variant: "success" });
        return { ok: true, entry: null };
      }
      const created = await createExpense(values);
      if (!created) return { ok: false };
      toast({ title: created.kind === "income" ? "Income added" : "Expense added", variant: "success" });
      void announceGoalReached(created);
      return { ok: true, entry: created };
    },
    [sync]
  );
}
