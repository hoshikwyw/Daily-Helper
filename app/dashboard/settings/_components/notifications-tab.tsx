"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, CardContent, CardFooter, CardHeader } from "@kwyw/kayv-glass-ui";
import { toast } from "@/lib/toast";
import { remindersSupported, sendTestReminder, syncReminders, type ReminderSyncOutcome } from "@/lib/notifications";
import { describeReminders, normalizeTime, remindersFor } from "@/lib/reminders";
import type { Settings } from "@/lib/settings";
import { ToggleRow } from "./toggle-row";

// Written for the person using the app. Every change saves at once, like the
// other tabs, and the phone is brought in line a moment later. Reminders ring
// on the phone only; in a browser the choices wait for the app there.

type NotificationsTabProps = {
  settings: Settings;
  onSave: (patch: Partial<Settings>) => void;
};

/** The fields this tab owns; nothing else is ever written from here. */
type ReminderFields = Pick<
  Settings,
  "dailyReminders" | "morningTime" | "eveningReminder" | "eveningTime" | "weeklyReview" | "weeklyTime"
>;

const SYNC_DELAY_MS = 800;

function TimeField({
  id,
  value,
  fallback,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  fallback: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <input
      id={id}
      type="time"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(normalizeTime(e.target.value, fallback))}
      className="h-10 w-28 rounded-lg border border-white/10 bg-white/10 px-2 text-sm text-slate-200 tabular-nums focus:border-white/30 focus:outline-none disabled:opacity-40"
    />
  );
}

export function NotificationsTab({ settings, onSave }: NotificationsTabProps) {
  const [onPhone, setOnPhone] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  // Set once the person changes something here, so the first render's
  // settings do not trigger a sync (the shell already did that on start).
  const touched = useRef(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    remindersSupported().then(setOnPhone);
  }, []);

  function report(outcome: ReminderSyncOutcome, current: Settings) {
    switch (outcome.status) {
      case "scheduled":
        toast({ title: "Reminders set on this phone", description: describeReminders(remindersFor(current)), variant: "success" });
        return;
      case "cleared":
        toast({ title: "Reminders switched off", variant: "success" });
        return;
      case "denied":
        toast({
          title: "Notifications are blocked",
          description: "Allow them for Kayv in Android Settings → Apps → Kayv → Notifications, then switch a reminder on again.",
          variant: "warning",
        });
        return;
      case "unsupported":
        return;
      case "failed":
        toast({ title: "Couldn't set reminders", description: outcome.message, variant: "danger" });
    }
  }

  /** Saves the change now and brings the phone in line once the person pauses. */
  function change(patch: Partial<ReminderFields>) {
    touched.current = true;
    const next: Settings = { ...settings, ...patch };
    onSave(patch);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      timer.current = null;
      setSyncing(true);
      const outcome = await syncReminders(next, { prompt: true });
      setSyncing(false);
      report(outcome, next);
    }, SYNC_DELAY_MS);
  }

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  async function handleTest() {
    const outcome = await sendTestReminder();
    if (outcome.status === "scheduled") toast({ title: "Sent", description: "It arrives in a few seconds.", variant: "success" });
    else report(outcome, settings);
  }

  return (
    <Card variant="elevated">
      <CardHeader title="Reminders" description="Nudges on your phone, at the times you choose. Changes save as you make them." />
      <CardContent>
        <div className="space-y-3">
          <div className="space-y-2">
            <ToggleRow
              title="Morning"
              description="What matters today: your tasks and habits."
              checked={settings.dailyReminders}
              onChange={(dailyReminders) => change({ dailyReminders })}
            />
            <div className="flex items-center justify-between px-3">
              <label htmlFor="morning-time" className="text-xs text-slate-400">
                Every day at
              </label>
              <TimeField
                id="morning-time"
                value={settings.morningTime}
                fallback="08:00"
                disabled={!settings.dailyReminders}
                onChange={(morningTime) => change({ morningTime })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <ToggleRow
              title="Evening"
              description="A line in the journal and a tap on your habits."
              checked={settings.eveningReminder}
              onChange={(eveningReminder) => change({ eveningReminder })}
            />
            <div className="flex items-center justify-between px-3">
              <label htmlFor="evening-time" className="text-xs text-slate-400">
                Every day at
              </label>
              <TimeField
                id="evening-time"
                value={settings.eveningTime}
                fallback="21:00"
                disabled={!settings.eveningReminder}
                onChange={(eveningTime) => change({ eveningTime })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <ToggleRow
              title="Weekly review"
              description="Sunday: see what the week added up to."
              checked={settings.weeklyReview}
              onChange={(weeklyReview) => change({ weeklyReview })}
            />
            <div className="flex items-center justify-between px-3">
              <label htmlFor="weekly-time" className="text-xs text-slate-400">
                Sundays at
              </label>
              <TimeField
                id="weekly-time"
                value={settings.weeklyTime}
                fallback="18:00"
                disabled={!settings.weeklyReview}
                onChange={(weeklyTime) => change({ weeklyTime })}
              />
            </div>
          </div>

          {onPhone === false && (
            <Alert variant="info" title="Phone only">
              Reminders ring from the Kayv app on your phone. Your choices are saved here and take effect
              the next time you open the app there.
            </Alert>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <div className="flex flex-wrap items-center gap-3">
          {onPhone && (
            <Button variant="secondary" size="sm" onClick={handleTest}>
              Send a test
            </Button>
          )}
          <p className="text-xs text-slate-500">
            {syncing
              ? "Updating the phone…"
              : onPhone
                ? describeReminders(remindersFor(settings))
                : "Saved on this device."}
          </p>
        </div>
      </CardFooter>
    </Card>
  );
}
