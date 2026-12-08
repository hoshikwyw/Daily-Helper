import type { Settings } from "@/lib/settings";

// Pure rules for phone reminders: which notifications the settings ask for,
// at what time, with what words. lib/notifications.ts hands these to the
// device; nothing here knows about Capacitor.

export type ReminderId = 1001 | 1002 | 1003;

export type Reminder = {
  id: ReminderId;
  title: string;
  body: string;
  hour: number;
  minute: number;
  /** 1 = Sunday … 7 = Saturday, the plugin's numbering; omitted for every day. */
  weekday?: number;
  /** Where a tap on the notification opens the app. */
  path: string;
};

/** Every reminder id the app ever schedules, so a sync can clear them all. */
export const REMINDER_IDS: ReminderId[] = [1001, 1002, 1003];

/** `HH:MM` to hours and minutes; anything unreadable falls back to the default. */
export function parseTime(value: string, fallback: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  const [hour, minute] = m ? [Number(m[1]), Number(m[2])] : [NaN, NaN];
  if (Number.isInteger(hour) && hour >= 0 && hour <= 23 && Number.isInteger(minute) && minute >= 0 && minute <= 59) {
    return { hour, minute };
  }
  const f = /^(\d{1,2}):(\d{2})$/.exec(fallback)!;
  return { hour: Number(f[1]), minute: Number(f[2]) };
}

/** `8:5` becomes `08:05`, for the time input and for storing. */
export function normalizeTime(value: string, fallback: string): string {
  const { hour, minute } = parseTime(value, fallback);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** The reminders the settings switch on. Empty when none are. */
export function remindersFor(settings: Settings): Reminder[] {
  const out: Reminder[] = [];
  if (settings.dailyReminders) {
    const t = parseTime(settings.morningTime, "08:00");
    out.push({
      id: 1001,
      title: "Good morning",
      body: "What matters today? Your tasks and habits are waiting.",
      ...t,
      path: "/dashboard",
    });
  }
  if (settings.eveningReminder) {
    const t = parseTime(settings.eveningTime, "21:00");
    out.push({
      id: 1002,
      title: "How was today?",
      body: "A line in the journal and a tap on your habits before bed.",
      ...t,
      path: "/dashboard/journal",
    });
  }
  if (settings.weeklyReview) {
    const t = parseTime(settings.weeklyTime, "18:00");
    out.push({
      id: 1003,
      title: "Your week in review",
      body: "Sunday evening: see what the week added up to.",
      ...t,
      weekday: 1,
      path: "/dashboard/review",
    });
  }
  return out;
}

/** One line for the settings page: "Morning 08:00, evening 21:00, and Sunday 18:00." */
export function describeReminders(reminders: Reminder[]): string {
  if (reminders.length === 0) return "No reminders.";
  const parts = reminders.map((r) => {
    const time = `${String(r.hour).padStart(2, "0")}:${String(r.minute).padStart(2, "0")}`;
    if (r.id === 1001) return `morning ${time}`;
    if (r.id === 1002) return `evening ${time}`;
    return `Sunday ${time}`;
  });
  const sentence = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}
