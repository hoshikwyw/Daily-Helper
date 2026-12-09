import { describe, expect, it } from "vitest";
import { INCOME_SHARE, TARGET_CATEGORIES, guidePercent, limitsWithGuides, shareOfIncome, suggestedLimits } from "@/lib/allocation";

describe("INCOME_SHARE", () => {
  it("adds up to the whole income", () => {
    const total = Object.values(INCOME_SHARE).reduce((s, v) => s + v, 0);
    expect(Math.round(total * 100)).toBe(100);
  });
});

describe("suggestedLimits", () => {
  it("is empty without income and sized to income otherwise", () => {
    expect(suggestedLimits(0)).toEqual({});
    expect(suggestedLimits(-5)).toEqual({});
    const limits = suggestedLimits(1_136_000);
    expect(limits.Housing).toBe(341_000);
    expect(limits["Food & Drink"]).toBe(170_000);
    expect(limits.Other).toBe(22_500);
    // Savings is a target to reach, so it gets no ceiling.
    expect(limits.Savings).toBeUndefined();
    expect(TARGET_CATEGORIES.has("Savings")).toBe(true);
    expect(Object.keys(limits).sort()).toEqual(
      Object.keys(INCOME_SHARE)
        .filter((c) => !TARGET_CATEGORIES.has(c))
        .sort()
    );
  });

  it("rounds to figures a person would write", () => {
    expect(suggestedLimits(10_000).Housing).toBe(3_000);
    expect(suggestedLimits(50_000).Shopping).toBe(4_000);
    expect(suggestedLimits(333_333).Housing).toBe(100_000);
  });
});

describe("limitsWithGuides", () => {
  it("keeps set budgets and fills the rest from the guides", () => {
    const { limits, guided } = limitsWithGuides({ "Food & Drink": 150_000, Coffee: 20_000 }, 1_000_000);
    expect(limits["Food & Drink"]).toBe(150_000);
    expect(limits.Coffee).toBe(20_000);
    expect(limits.Housing).toBe(300_000);
    expect(guided.has("Housing")).toBe(true);
    expect(guided.has("Food & Drink")).toBe(false);
    expect(guided.has("Coffee")).toBe(false);
  });

  it("changes nothing in a month with no income", () => {
    const { limits, guided } = limitsWithGuides({ Housing: 1 }, 0);
    expect(limits).toEqual({ Housing: 1 });
    expect(guided.size).toBe(0);
  });
});

describe("shareOfIncome and guidePercent", () => {
  it("compares to income and names the guide's share", () => {
    expect(shareOfIncome(515_000, 1_136_000)).toBe(45);
    expect(shareOfIncome(10, 0)).toBeNull();
    expect(guidePercent("Housing")).toBe(30);
    expect(guidePercent("Coffee")).toBeNull();
  });
});
