import { REMINDER_IDS, remindersFor, type Reminder } from "@/lib/reminders";
import type { Settings } from "@/lib/settings";

// Puts the reminders on the device. Android only, through Capacitor's local
// notifications: a browser tab cannot ring at 8 a.m. with the page closed.
// Everything scheduled here is a repeating local alarm; nothing leaves the phone.

export type ReminderSyncOutcome =
  /** The device now holds exactly the reminders the settings ask for. */
  | { status: "scheduled"; count: number }
  /** Nothing is switched on; anything previously scheduled was cleared. */
  | { status: "cleared" }
  /** Notifications are not allowed (refused, or never asked and `prompt` was off). */
  | { status: "denied" }
  /** Not the phone app. */
  | { status: "unsupported" }
  | { status: "failed"; message: string };

export type SyncOptions = {
  /**
   * Whether to show the system permission dialog if it has not been answered.
   * True from the Settings page, where the person just asked for reminders;
   * false at app start, where a dialog out of nowhere would be a surprise.
   */
  prompt: boolean;
};

/** True in the Android (or iOS) build, where local notifications exist. */
export async function remindersSupported(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const { Capacitor } = await import("@capacitor/core");
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("LocalNotifications");
}

/**
 * Makes the device match the settings: every reminder id is cleared, then
 * the enabled ones are scheduled again. Idempotent, so it is safe to run on
 * every app start; a reboot or an update cannot leave stale alarms behind.
 */
export async function syncReminders(settings: Settings, options: SyncOptions): Promise<ReminderSyncOutcome> {
  if (!(await remindersSupported())) return { status: "unsupported" };
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const wanted = remindersFor(settings);
    await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
    if (wanted.length === 0) return { status: "cleared" };

    let permission = await LocalNotifications.checkPermissions();
    const unanswered = permission.display === "prompt" || permission.display === "prompt-with-rationale";
    if (unanswered && options.prompt) permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") return { status: "denied" };

    await LocalNotifications.schedule({ notifications: wanted.map(toNotification) });
    return { status: "scheduled", count: wanted.length };
  } catch (err) {
    console.error("Couldn't schedule reminders", err);
    return { status: "failed", message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * A daily or weekly repeat at a wall-clock time. Inexact on purpose: an
 * exact alarm would send the person to a system settings screen the first
 * time they save, and a nudge may arrive a little late while the phone is
 * dozing without losing its point.
 */
function toNotification(r: Reminder) {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    schedule: {
      on: { hour: r.hour, minute: r.minute, ...(r.weekday ? { weekday: r.weekday } : {}) },
      allowWhileIdle: true,
    },
    isExactNotification: false,
    extra: { path: r.path },
  };
}

/** Fires one notification a few seconds out, so the person can see what one looks like. */
export async function sendTestReminder(): Promise<ReminderSyncOutcome> {
  if (!(await remindersSupported())) return { status: "unsupported" };
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") return { status: "denied" };
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 1999,
          title: "This is a Kayv reminder",
          body: "Your real ones will look like this, at the times you chose.",
          schedule: { at: new Date(Date.now() + 5_000) },
          isExactNotification: false,
          extra: { path: "/dashboard/settings" },
        },
      ],
    });
    return { status: "scheduled", count: 1 };
  } catch (err) {
    console.error("Couldn't send the test reminder", err);
    return { status: "failed", message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Opens the page a tapped reminder points at. Resolves to the function that
 * stops listening; nothing happens outside the phone app.
 */
export async function onReminderTap(navigate: (path: string) => void): Promise<() => void> {
  if (!(await remindersSupported())) return () => {};
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const handle = await LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
    const path = event.notification.extra?.path;
    navigate(typeof path === "string" && path.startsWith("/dashboard") ? path : "/dashboard");
  });
  return () => {
    void handle.remove();
  };
}
