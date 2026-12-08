"use client";

import { useCallback } from "react";
import { toast } from "@/lib/toast";
import { createExpense, type NewExpense } from "@/lib/api/expenses";
import { createRecurrence } from "@/lib/api/recurrences";
import { goalJustReached } from "@/lib/api/savings-goals";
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
      // One toast: a second one would morph the first away, so the goal news
      // rides along with the confirmation when there is any.
      const reached = await goalJustReached(created);
      const saved = created.kind === "income" ? "Income added" : "Expense added";
      toast(
        reached
          ? { title: `${reached.emoji} Goal reached`, description: `${saved}. ${reached.name} is fully funded.`, variant: "success" }
          : { title: saved, variant: "success" }
      );
      return { ok: true, entry: created };
    },
    [sync]
  );
}
