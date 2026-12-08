// Preferences, persisted per device in localStorage. Deliberately not in
// Supabase: the theme already persists this way, nothing here is worth syncing
// between a phone and a laptop, and the Capacitor builds need no round-trip
// before the first paint. Accounts are per person; preferences are per device.

export type Settings = {
  displayName: string;
  timezone: string;
  /** Phone reminders (the Android app only): a morning nudge, an evening one, a Sunday review. */
  dailyReminders: boolean;
  /** `HH:MM`, 24-hour, device local time. */
  morningTime: string;
  eveningReminder: boolean;
  eveningTime: string;
  weeklyReview: boolean;
  weeklyTime: string;
  /** Bumped when the meaning of the reminder switches changes; see loadSettings. */
  remindersVersion: number;
  compactMode: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  // Empty until the person types one: the Today page then greets without a name.
  displayName: "",
  timezone: "UTC+8",
  dailyReminders: false,
  morningTime: "08:00",
  eveningReminder: false,
  eveningTime: "21:00",
  weeklyReview: false,
  weeklyTime: "18:00",
  remindersVersion: 1,
  compactMode: false,
};

export const TIMEZONES = [
  { value: "UTC-8", label: "UTC-8 (PST)" },
  { value: "UTC-5", label: "UTC-5 (EST)" },
  { value: "UTC+0", label: "UTC+0 (GMT)" },
  { value: "UTC+1", label: "UTC+1 (CET)" },
  { value: "UTC+5:30", label: "UTC+5:30 (IST)" },
  { value: "UTC+8", label: "UTC+8 (SGT / HKT)" },
  { value: "UTC+9", label: "UTC+9 (JST)" },
];

const STORAGE_KEY = "kayv:settings";

/**
 * Reads stored settings, falling back to defaults. Safe to call on the server
 * (returns defaults) and safe against corrupt or partial stored JSON.
 */
export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    // Spread over the defaults so a payload written by an older build can't
    // leave a newly-added field undefined.
    const stored = JSON.parse(raw) as Partial<Settings>;
    // Before version 1 the reminder switches saved a wish and did nothing. Now
    // they ring a phone, so an old "on" is not carried over unasked.
    if (stored.remindersVersion === undefined) {
      stored.dailyReminders = false;
      stored.weeklyReview = false;
    }
    return { ...DEFAULT_SETTINGS, ...stored };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage disabled or full (private browsing) — preferences simply won't
    // survive a reload, which shouldn't break the page the user is on.
  }
}
