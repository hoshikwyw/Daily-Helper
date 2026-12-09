// Spending guides from income. When a month has income and a category has no
// budget of its own, a guideline share of that income stands in as its limit,
// so the bars say "how much of what came in" rather than "how much of what
// went out", and a person can see where to hold back before the month ends.

/**
 * Guideline share of monthly income per built-in expense category. They add
 * up to 100%: a month spent exactly to the guides is a month that broke even,
 * with a tenth set aside. Custom categories have no guide; set a budget.
 */
export const INCOME_SHARE: Record<string, number> = {
  Housing: 0.3,
  "Food & Drink": 0.15,
  Transport: 0.1,
  Utilities: 0.1,
  Savings: 0.1,
  Shopping: 0.08,
  Entertainment: 0.05,
  Health: 0.05,
  Education: 0.05,
  Other: 0.02,
};

/**
 * Shares that are targets to reach rather than ceilings to stay under. They
 * count in the 100% but get no limit bar: more than the share is the point.
 */
export const TARGET_CATEGORIES: ReadonlySet<string> = new Set(["Savings"]);

/** Rounds a guide to a figure a person would write down themselves. */
function roundGuide(amount: number): number {
  if (amount >= 100_000) return Math.round(amount / 1000) * 1000;
  if (amount >= 10_000) return Math.round(amount / 500) * 500;
  return Math.round(amount / 100) * 100;
}

/**
 * The guide limit for each category that has a share, from this month's
 * income. Empty when nothing came in: a guide of zero would only say "over".
 */
export function suggestedLimits(income: number): Record<string, number> {
  const limits: Record<string, number> = {};
  if (!(income > 0)) return limits;
  for (const [category, share] of Object.entries(INCOME_SHARE)) {
    if (TARGET_CATEGORIES.has(category)) continue;
    const amount = roundGuide(income * share);
    if (amount > 0) limits[category] = amount;
  }
  return limits;
}

/**
 * Limits in force for the month: a budget the person set wins; a category
 * without one takes its guide. The second value says which came from where.
 */
export function limitsWithGuides(
  explicit: Record<string, number>,
  income: number
): { limits: Record<string, number>; guided: Set<string> } {
  const limits = { ...explicit };
  const guided = new Set<string>();
  for (const [category, amount] of Object.entries(suggestedLimits(income))) {
    if (category in limits) continue;
    limits[category] = amount;
    guided.add(category);
  }
  return { limits, guided };
}

/** `amount` as a whole-number percent of `income`; null when there is no income to compare to. */
export function shareOfIncome(amount: number, income: number): number | null {
  if (!(income > 0)) return null;
  return Math.round((amount / income) * 100);
}

/** The guide's share for a category, as a whole-number percent, or null. */
export function guidePercent(category: string): number | null {
  const share = INCOME_SHARE[category];
  return share === undefined ? null : Math.round(share * 100);
}
