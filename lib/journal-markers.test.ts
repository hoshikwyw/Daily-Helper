import { describe, expect, it } from "vitest";
import { countWrittenDays, journalMarkers, markerFor, monthBounds } from "@/lib/journal-markers";

const entry = (date: string, patch: { mood?: "great" | "bad" | null; content?: string; highlights?: string[] } = {}) => ({
  date,
  mood: patch.mood ?? null,
  content: patch.content ?? "",
  highlights: patch.highlights ?? [],
});

describe("markerFor", () => {
  it("tells a written day from a mood-only day and ignores an empty one", () => {
    expect(markerFor(entry("2026-12-01", { content: "Rain." }))).toEqual({ mood: null, written: true });
    expect(markerFor(entry("2026-12-01", { highlights: ["walk"] }))).toEqual({ mood: null, written: true });
    expect(markerFor(entry("2026-12-01", { mood: "great" }))).toEqual({ mood: "great", written: false });
    expect(markerFor(entry("2026-12-01", { content: "   " }))).toBeNull();
    expect(markerFor(null)).toBeNull();
  });
});

describe("journalMarkers", () => {
  it("keys by date and skips days with nothing in them", () => {
    const markers = journalMarkers([
      entry("2026-12-01", { content: "a" }),
      entry("2026-12-02"),
      entry("2026-12-03", { mood: "bad", content: "b" }),
    ]);
    expect(Object.keys(markers)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(markers["2026-12-03"]).toEqual({ mood: "bad", written: true });
  });
});

describe("countWrittenDays and monthBounds", () => {
  it("counts one month's written days only and bounds it correctly, leap years included", () => {
    const markers = journalMarkers([
      entry("2026-12-01", { content: "a" }),
      entry("2026-12-02", { mood: "great" }),
      entry("2026-11-30", { content: "b" }),
    ]);
    expect(countWrittenDays(markers, "2026-12")).toBe(1);
    expect(monthBounds(2026, 11)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(monthBounds(2028, 1)).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});
