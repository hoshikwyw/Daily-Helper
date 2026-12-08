import { describe, expect, it } from "vitest";
import { DUE_CHOICES, appendNote, dueDateFor } from "@/lib/quick-capture";

describe("dueDateFor", () => {
  it("maps the three chips to a date or none", () => {
    expect(dueDateFor("today", "2026-12-07")).toBe("2026-12-07");
    expect(dueDateFor("tomorrow", "2026-12-31")).toBe("2027-01-01");
    expect(dueDateFor("none", "2026-12-07")).toBeNull();
    expect(DUE_CHOICES.map((c) => c.value)).toEqual(["today", "tomorrow", "none"]);
  });
});

describe("appendNote", () => {
  it("starts the day's entry or adds a paragraph to it", () => {
    expect(appendNote("", "Called mum")).toBe("Called mum");
    expect(appendNote("Morning run.", "  Called mum \n")).toBe("Morning run.\n\nCalled mum");
    expect(appendNote("Morning run.\n\n", "Lunch")).toBe("Morning run.\n\nLunch");
  });

  it("leaves the entry alone for an empty note", () => {
    expect(appendNote("Kept", "   ")).toBe("Kept");
    expect(appendNote("", "")).toBe("");
  });
});
