import { Card, CardHeader, CardContent, Button } from "@kwyw/kayv-glass-ui";
import {
  MONTHS,
  categoryColor,
  filterByCategory,
  getCategoryOverview,
  getTotals,
  totalSpent,
  type ColorMap,
  type MonthActivity,
} from "@/lib/expenses";
import { plural } from "@/lib/text";
import type { BudgetProgress } from "@/lib/budgets";
import { EmptyState } from "@/components/ui/empty-state";
import { BalanceSummary } from "@/components/ui/balance-summary";
import { CategorySplit } from "@/components/ui/category-split";
import { CategoryFilter } from "@/components/ui/category-filter";
import { CategoryOverviewCard } from "@/components/ui/category-overview";
import { ExpenseRow } from "./expense-row";
import { MonthPicker } from "./month-picker";
import type { Expense } from "@/lib/types";

type MonthlyTabProps = {
  selectedMonth: number;
  onMonthChange: (value: number) => void;
  selectedMonthYear: number;
  onMonthYearChange: (value: number) => void;
  entries: Expense[];
  /** The month before, for the category comparison; null when it is not loaded. */
  previousEntries: Expense[] | null;
  /** Per-month roll-up for the selected year, from `getMonthActivity`. */
  activity: MonthActivity[];
  loading: boolean;
  colorMap: ColorMap;
  /** This month's spending against its limits, keyed by category. */
  budgets: Record<string, BudgetProgress>;
  /** How many of those limits are income guides rather than set budgets. */
  guideCount: number;
  /** Saves the guides as budgets for the month. */
  onKeepGuides: () => void;
  /** Spending categories to offer as filters. */
  categoryOptions: { name: string; color: string }[];
  /** The category in focus, or null for everything. */
  category: string | null;
  onCategoryChange: (category: string | null) => void;
  onDelete: (id: string) => void;
  /** Opens an entry for editing. */
  onEdit: (entry: Expense) => void;
  onSetBudgets: () => void;
  onExport: () => void;
};

export function MonthlyTab({
  selectedMonth,
  onMonthChange,
  selectedMonthYear,
  onMonthYearChange,
  entries,
  previousEntries,
  activity,
  loading,
  colorMap,
  budgets,
  guideCount,
  onKeepGuides,
  categoryOptions,
  category,
  onCategoryChange,
  onDelete,
  onEdit,
  onSetBudgets,
  onExport,
}: MonthlyTabProps) {
  const setCount = Object.values(budgets).filter((b) => !b.guide).length;
  const totals = getTotals(entries);
  const now = new Date();
  const isThisMonth =
    selectedMonthYear === now.getFullYear() && selectedMonth === now.getMonth();
  const monthLabel = `${MONTHS[selectedMonth]} ${selectedMonthYear}`;

  // With a category in focus the figures narrow to it: an overview card in
  // place of the balance and the split, and only its entries in the list.
  const shown = category ? filterByCategory(entries, category) : entries;

  return (
    // Same placement as the Daily tab: the picker leads on a phone and takes
    // the left rail on a wide screen.
    <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] gap-4 lg:gap-6 lg:items-start">
      <Card variant="elevated">
        <CardHeader title="Pick a month" description="Dotted months have entries." />
        <CardContent>
          <MonthPicker
            year={selectedMonthYear}
            onYearChange={onMonthYearChange}
            selectedMonth={selectedMonth}
            onSelect={onMonthChange}
            activity={activity}
            loading={loading}
          />
        </CardContent>
      </Card>

      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-100 truncate">{monthLabel}</p>
            {isThisMonth && <p className="text-xs text-slate-400">This month</p>}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={onSetBudgets}>
              ◎ Budgets
            </Button>
            <Button variant="ghost" size="sm" onClick={onExport}>
              ⬇ Save image
            </Button>
          </div>
        </div>

        <CategoryFilter options={categoryOptions} value={category} onChange={onCategoryChange} />

        {category ? (
          <CategoryOverviewCard
            overview={getCategoryOverview(entries, category)}
            color={categoryColor(colorMap, "expense", category)}
            periodLabel={monthLabel}
            previousTotal={previousEntries ? totalSpent(previousEntries, category) : null}
            previousLabel="last month"
            budget={budgets[category] ?? null}
          />
        ) : (
          <>
            <BalanceSummary totals={totals} netLabel="Collected this month" />

            <Card variant="elevated">
              <CardHeader
                title="By category"
                description={
                  guideCount > 0
                    ? setCount > 0
                      ? "Each category against your budget, or a guide share of this month's income where none is set."
                      : "Each category against a guide share of this month's income. Set a budget to override any."
                    : setCount > 0
                      ? "Spending against this month's budgets."
                      : "Record this month's income and each category gets a guide to stay under."
                }
              />
              <CardContent>
                {guideCount > 0 && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-400">
                    <span>Guides follow the income as it changes. Keep them as budgets to pin them.</span>
                    <Button variant="ghost" size="sm" onClick={onKeepGuides}>
                      Keep guides as budgets
                    </Button>
                  </div>
                )}
                <CategorySplit
                  entries={entries}
                  colorMap={colorMap}
                  period="this month"
                  budgets={budgets}
                  income={totals.income}
                />
              </CardContent>
            </Card>
          </>
        )}

        <Card variant="elevated">
          <CardHeader
            title={category ? `${category} entries` : "All Entries"}
            description={plural(shown.length, "entry", "entries")}
          />
          <CardContent>
            {shown.length === 0 ? (
              <EmptyState padding="lg">
                {category ? `Nothing spent on ${category} this month.` : "No entries this month."}
              </EmptyState>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {shown.map((entry) => (
                  <ExpenseRow
                    key={entry.id}
                    expense={entry}
                    colorMap={colorMap}
                    onDelete={onDelete}
                    onEdit={onEdit}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
