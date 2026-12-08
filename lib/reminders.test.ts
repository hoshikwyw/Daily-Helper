import { describe, expect, it } from "vitest";
import { REMINDER_IDS, describeReminders, normalizeTime, parseTime, remindersFor } from "@/lib/reminders";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/settings";

const settings = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

describe("parseTime and normalizeTime", () => {
  it("reads HH:MM and falls back on anything else", () => {
    expect(parseTime("08:30", "09:00")).toEqual({ hour: 8, minute: 30 });
    expect(parseTime("8:05", "09:00")).toEqual({ hour: 8, minute: 5 });
    expect(parseTime("23:59", "09:00")).toEqual({ hour: 23, minute: 59 });
    expect(parseTime("24:00", "09:00")).toEqual({ hour: 9, minute: 0 });
    expect(parseTime("", "21:15")).toEqual({ hour: 21, minute: 15 });
    expect(parseTime("noon", "21:15")).toEqual({ hour: 21, minute: 15 });
    expect(normalizeTime("8:05", "09:00")).toBe("08:05");
    expect(normalizeTime("8:5", "09:00")).toBe("09:00");
    expect(normalizeTime("bad", "09:00")).toBe("09:00");
  });
});

describe("remindersFor", () => {
  it("is empty by default and follows each switch", () => {
    expect(remindersFor(DEFAULT_SETTINGS)).toEqual([]);
    const all = remindersFor(
      settings({
        dailyReminders: true,
        morningTime: "07:45",
        eveningReminder: true,
        eveningTime: "21:30",
        weeklyReview: true,
        weeklyTime: "17:00",
      })
    );
    expect(all.map((r) => r.id)).toEqual(REMINDER_IDS);
    expect(all[0]).toMatchObject({ hour: 7, minute: 45, path: "/dashboard" });
    expect(all[0].weekday).toBeUndefined();
    expect(all[1]).toMatchObject({ hour: 21, minute: 30, path: "/dashboard/journal" });
    expect(all[2]).toMatchObject({ hour: 17, minute: 0, weekday: 1, path: "/dashboard/review" });
  });

  it("uses the default time when a stored one is unreadable", () => {
    const [morning] = remindersFor(settings({ dailyReminders: true, morningTime: "??" }));
    expect(morning).toMatchObject({ hour: 8, minute: 0 });
  });
});

describe("describeReminders", () => {
  it("reads as a sentence", () => {
    expect(describeReminders([])).toBe("No reminders.");
    const all = remindersFor(settings({ dailyReminders: true, eveningReminder: true, weeklyReview: true }));
    expect(describeReminders(all)).toBe("Morning 08:00, evening 21:00 and Sunday 18:00.");
    expect(describeReminders(all.slice(1, 2))).toBe("Evening 21:00.");
  });
});
