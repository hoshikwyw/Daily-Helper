"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Tabs, TabList, Tab, TabPanels, TabPanel } from "@kwyw/kayv-glass-ui";
import { toast } from "@/lib/toast";
import { deleteExpense, listExpensesInRange, updateExpense, type NewExpense } from "@/lib/api/expenses";
import type { Schedule } from "@/lib/recurrence";
import { useCreateEntry } from "@/hooks/use-create-entry";
import { onDataChanged } from "@/lib/data-events";
import { useBudgets } from "@/hooks/use-budgets";
import { useSavingsGoals } from "@/hooks/use-savings-goals";
import { goalsProgress, totalSaved, unassignedSavings } from "@/lib/savings-goals";
import { SAVINGS_CATEGORY } from "@/lib/game";
import { goalJustReached, type NewGoal } from "@/lib/api/savings-goals";
import { SavingsTab } from "./_components/savings-tab";
import { GoalModal } from "./_components/goal-modal";
import { useExpenseCategories } from "@/hooks/use-expense-categories";
import { useExpenseYear } from "@/hooks/use-expense-year";
import { budgetProgress, effectiveBudgets } from "@/lib/budgets";
import { limitsWithGuides } from "@/lib/allocation";
import { SetBudgetsModal } from "./_components/set-budgets-modal";
import { useRecurrenceSync } from "@/components/recurrence-sync";
import { RecurringRulesModal } from "@/components/ui/recurring-rules-modal";
import {
  formatLongDate,
  formatWeekday,
  monthPrefix,
  sameDayInMonth,
  toISODate,
  todayISO,
} from "@/lib/date";
import {
  KIND_TEXT_COLORS,
  MONTHS,
  buildImageCategories,
  categoryFilterOptions,
  filterByCategory,
  fmt,
  fmtEntry,
  fmtSigned,
  getAccentHex,
  getDayActivity,
  getMonthActivity,
  getMonthlyTotals,
  getTotals,
} from "@/lib/expenses";
import { exportExpenseImage } from "@/lib/expenseImage";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader } from "@/components/ui/page-header";
import { DailyTab } from "./_components/daily-tab";
import { MonthlyTab } from "./_components/monthly-tab";
import { YearlyTab } from "./_components/yearly-tab";
import { AddEntryModal } from "./_components/add-entry-modal";
import { ManageCategoriesModal } from "./_components/manage-categories-modal";
import type { EntryKind, Expense, SavingsGoal } from "@/lib/types";

export default function ExpensesPage() {
  const today = new Date();
  const [activeTab, setActiveTab] = useState("daily");

  const [fetchYear, setFetchYear] = useState(today.getFullYear());
  const { entries, loading, addEntry, removeEntry, replaceEntry } = useExpenseYear(fetchYear);

  const [selectedDate, setSelectedDate] = useState(toISODate(today));
  // The month the daily calendar is showing. Kept apart from selectedDate so
  // the user can browse other months without losing the day they picked.
  const [calendarView, setCalendarView] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedMonthYear, setSelectedMonthYear] = useState(today.getFullYear());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());

  const { customCategories, allCategories, colorMap, addCategory, removeCategory } =
    useExpenseCategories();

  const [showCreate, setShowCreate] = useState(false);
  // The entry open in the form for editing; null means the form creates.
  const [editingEntry, setEditingEntry] = useState<Expense | null>(null);
  const [showManageCategories, setShowManageCategories] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const [showBudgets, setShowBudgets] = useState(false);
  // Savings goals: the form for one, and the preset "Add money" gives the entry form.
  const [showGoal, setShowGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [entryPreset, setEntryPreset] = useState<{ category: string; goal_id: string | null } | null>(null);
  // One spending category in focus on the Monthly and Yearly tabs; shared so
  // the choice survives switching between them.
  const [category, setCategory] = useState<string | null>(null);
  // December of the previous year, fetched only when January is in focus
  // with a category: it is the one comparison month the loaded year lacks.
  const [december, setDecember] = useState<{ year: number; rows: Expense[] } | null>(null);
  const { version: syncVersion } = useRecurrenceSync();
  const createEntry = useCreateEntry();
  const { budgets, saveBudget } = useBudgets();
  const savings = useSavingsGoals();
  const refreshSavings = savings.refresh;

  // The recurrence sync can insert Savings entries at any time (on mount, or
  // after a repeat is set up); the goal totals follow it.
  useEffect(() => {
    void refreshSavings();
  }, [syncVersion, refreshSavings]);
  useEffect(() => {
    return onDataChanged((event) => {
      if (event.kind === "expenses") void refreshSavings();
    });
  }, [refreshSavings]);

  // Each tab can land on a year outside the currently-loaded one — the daily
  // calendar by flipping months, the others via their year pickers. Syncing
  // fetchYear triggers the reload above.
  useEffect(() => {
    const target =
      activeTab === "daily"
        ? calendarView.year
        : activeTab === "monthly"
          ? selectedMonthYear
          : selectedYear;
    if (target !== fetchYear) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFetchYear(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, calendarView.year, selectedMonthYear, selectedYear]);

  // Flipping months carries the selected day along (same day number, clamped
  // to the new month). The figures beside the calendar then always describe a
  // day that is on screen and inside the loaded year.
  function handleCalendarViewChange(year: number, month: number) {
    setCalendarView({ year, month });
    setSelectedDate((prev) => sameDayInMonth(prev, year, month));
  }

  async function handleCreateEntry(values: NewExpense, repeat: Schedule | null): Promise<boolean> {
    const result = await createEntry(values, repeat);
    if (!result.ok) return false;
    // A repeating rule's entries arrive through the sync and its version;
    // the goal check happens inside createEntry.
    if (result.entry) {
      addEntry(result.entry);
      void savings.refresh();
    }
    return true;
  }

  function openEdit(entry: Expense) {
    setEditingEntry(entry);
    setShowCreate(true);
  }

  function closeEntryForm() {
    setShowCreate(false);
    setEditingEntry(null);
    setEntryPreset(null);
  }

  function openContribution(goal: SavingsGoal) {
    setEntryPreset({ category: SAVINGS_CATEGORY, goal_id: goal.id });
    setShowCreate(true);
  }

  async function handleCreateGoal(values: NewGoal): Promise<boolean> {
    if (!(await savings.addGoal(values))) return false;
    toast({ title: "Goal created", variant: "success" });
    return true;
  }

  async function handleUpdateGoal(id: string, values: NewGoal): Promise<boolean> {
    if (!(await savings.editGoal(id, values))) return false;
    toast({ title: "Goal updated", variant: "success" });
    return true;
  }

  async function handleDeleteGoal(goal: SavingsGoal) {
    if (!(await savings.removeGoal(goal.id))) return;
    // The database unlinked its entries; the loaded year must agree, or an
    // edit of one would resend the dead id.
    for (const e of entries) if (e.goal_id === goal.id) replaceEntry({ ...e, goal_id: null });
    toast({
      title: "Goal deleted",
      description: "Its entries stay in the ledger as savings with no goal.",
      variant: "warning",
    });
  }

  async function handleUpdateEntry(id: string, values: NewExpense): Promise<boolean> {
    const updated = await updateExpense(id, values);
    if (!updated) return false;
    replaceEntry(updated);
    const reached = await goalJustReached(updated);
    toast(
      reached
        ? { title: `${reached.emoji} Goal reached`, description: `Entry updated. ${reached.name} is fully funded.`, variant: "success" }
        : { title: "Entry updated", variant: "success" }
    );
    void savings.refresh();
    return true;
  }

  async function handleDelete(id: string) {
    if (!(await deleteExpense(id))) return;
    removeEntry(id);
    toast({ title: "Entry deleted", variant: "warning" });
    void savings.refresh();
  }

  async function handleAddCategory(
    kind: EntryKind,
    name: string,
    color: string
  ): Promise<boolean> {
    if (allCategories[kind].some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast({ title: "Category already exists", variant: "danger" });
      return false;
    }
    if (!(await addCategory(kind, name, color))) return false;
    toast({ title: "Category added", variant: "success" });
    return true;
  }

  async function handleDeleteCategory(id: string) {
    const name = customCategories.find((c) => c.id === id)?.name;
    if (!(await removeCategory(id))) return;
    // A budget is keyed by name, so it would otherwise outlive its category
    // and keep showing a limit nobody can spend against. End it from this
    // month on; earlier months keep their history.
    const thisMonth = monthPrefix(today.getFullYear(), today.getMonth());
    if (name && effectiveBudgets(budgets, thisMonth)[name]) {
      await saveBudget(name, thisMonth, 0);
    }
    toast({ title: "Category removed", variant: "warning" });
  }

  async function handleExportImage(
    periodLabel: string,
    title: string,
    subtitle: string | undefined,
    scoped: Expense[],
    /** The category in focus, when the export is one category's spending only. */
    focus: string | null = null
  ) {
    if (scoped.length === 0) {
      toast({ title: "Nothing to export here yet", variant: "warning" });
      return;
    }
    const totals = getTotals(scoped);
    // A single category is spending only: lead with what was spent and leave
    // the income/expense split out rather than showing a month "in the red".
    const slug = (text: string) => text.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const outcome = await exportExpenseImage(
        {
          periodLabel,
          title,
          subtitle: focus ?? subtitle,
          total: focus ? fmt(totals.expense) : fmtSigned(totals.net),
          totalLabel: focus ? `SPENT ON ${focus.toUpperCase()}` : "MONEY LEFT",
          income: focus ? undefined : fmt(totals.income),
          expense: fmt(totals.expense),
          entries: scoped.length,
          categories: buildImageCategories(scoped, colorMap, "expense"),
          accent: getAccentHex(),
          footerNote: `Exported ${todayISO()}`,
        },
        `kayv-money-${periodLabel.toLowerCase()}-${slug(title)}${focus ? `-${slug(focus)}` : ""}.png`
      );
    if (outcome === "saved") toast({ title: "Image ready 🎁", variant: "success" });
    if (outcome === "failed") toast({ title: "Couldn't export image", variant: "danger" });
  }

  // ── Derived data ──
  const dailyEntries = useMemo(
    () => entries.filter((e) => e.date === selectedDate),
    [entries, selectedDate]
  );

  const dayActivity = useMemo(() => getDayActivity(entries), [entries]);

  const monthActivity = useMemo(
    () => getMonthActivity(dayActivity, selectedMonthYear),
    [dayActivity, selectedMonthYear]
  );

  const selectedMonthPrefix = monthPrefix(selectedMonthYear, selectedMonth);

  const categoryOptions = useMemo(
    () => categoryFilterOptions(allCategories.expense, entries),
    [allCategories, entries]
  );

  // A chosen category whose chip has gone (deleted, or absent from this year)
  // must not keep filtering invisibly, so the filter applies only while its
  // chip is on screen.
  const activeCategory =
    category && categoryOptions.some((o) => o.name === category) ? category : null;

  useEffect(() => {
    if (selectedMonth !== 0 || !activeCategory) return;
    const year = selectedMonthYear - 1;
    if (december?.year === year) return;
    let cancelled = false;
    listExpensesInRange(`${year}-12-01`, `${year}-12-31`).then((rows) => {
      if (!cancelled) setDecember({ year, rows });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, selectedMonthYear, activeCategory, december]);

  // The month before, for the category comparison; null while December of
  // the previous year is still being fetched.
  const previousMonthEntries = useMemo(() => {
    if (selectedMonth === 0) {
      return december?.year === selectedMonthYear - 1 ? december.rows : null;
    }
    const prefix = monthPrefix(selectedMonthYear, selectedMonth - 1);
    return entries.filter((e) => e.date.startsWith(prefix));
  }, [entries, selectedMonth, selectedMonthYear, december]);

  const monthlyEntries = useMemo(
    () => entries.filter((e) => e.date.startsWith(selectedMonthPrefix)),
    [entries, selectedMonthPrefix]
  );

  // The limits in force for the selected month: budgets set by the person
  // (set once, carried forward), and for every other built-in category a
  // guide share of the month's income, so the moment income is recorded each
  // category has a line to stay under. Then how the spending sits against them.
  const monthLimits = useMemo(
    () => effectiveBudgets(budgets, selectedMonthPrefix),
    [budgets, selectedMonthPrefix]
  );
  const monthIncome = useMemo(() => getTotals(monthlyEntries).income, [monthlyEntries]);
  const monthGuides = useMemo(() => limitsWithGuides(monthLimits, monthIncome), [monthLimits, monthIncome]);
  const monthBudgets = useMemo(
    () => budgetProgress(monthGuides.limits, monthlyEntries, monthGuides.guided),
    [monthGuides, monthlyEntries]
  );

  /** Writes every guide as a real budget for the month, so it stays when income changes. */
  async function handleKeepGuides() {
    const guided = [...monthGuides.guided];
    const results = await Promise.all(guided.map((c) => saveBudget(c, selectedMonthPrefix, monthGuides.limits[c])));
    const failed = guided.filter((_, i) => !results[i]);
    if (failed.length === 0) {
      toast({
        title: "Guides saved as budgets",
        description: `${guided.length} limits for ${MONTHS[selectedMonth]} onward. Change any under ◎ Budgets.`,
        variant: "success",
      });
    } else {
      toast({
        title: failed.length === guided.length ? "Couldn't save the guides" : "Some guides were not saved",
        description: `${failed.join(", ")} still follow the income. Try again in a moment.`,
        variant: "danger",
      });
    }
  }

  const monthlyTotals = useMemo(
    () => getMonthlyTotals(entries, selectedYear),
    [entries, selectedYear]
  );

  const goalRows = useMemo(
    () => goalsProgress(savings.goals, savings.entries, todayISO()),
    [savings.goals, savings.entries]
  );

  // Two years either side of today, plus whichever years are currently picked:
  // the Monthly calendar can flip past the window, and a Select whose value
  // is not among its options renders blank.
  const yearList = useMemo(() => {
    const years = new Set(Array.from({ length: 5 }, (_, i) => today.getFullYear() - 2 + i));
    years.add(selectedMonthYear);
    years.add(selectedYear);
    return [...years].sort((a, b) => a - b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonthYear, selectedYear]);

  return (
    <PageContainer>
      <PageHeader
        breadcrumb={[{ label: "Today", href: "/dashboard" }, { label: "Money" }]}
        title="Money"
        subtitle="Track income and spending, and see what's left."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setShowRecurring(true)}>
              ⟳ Recurring
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowManageCategories(true)}>
              ⚙ Categories
            </Button>
            <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
              + Add Entry
            </Button>
          </>
        }
      />

      <div className="relative">
        <Tabs value={activeTab} onChange={setActiveTab}>
          <TabList className="scroll-x">
            <Tab value="daily">Daily</Tab>
            <Tab value="monthly">Monthly</Tab>
            <Tab value="yearly">Yearly</Tab>
            <Tab value="savings">Savings</Tab>
          </TabList>

          <TabPanels>
            <TabPanel value="daily">
              <DailyTab
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                viewYear={calendarView.year}
                viewMonth={calendarView.month}
                onViewChange={handleCalendarViewChange}
                activity={dayActivity}
                loading={loading}
                entries={dailyEntries}
                colorMap={colorMap}
                onDelete={handleDelete}
                onEdit={openEdit}
                onAdd={() => setShowCreate(true)}
                onExport={() =>
                  handleExportImage(
                    "Daily",
                    formatLongDate(selectedDate),
                    formatWeekday(selectedDate),
                    dailyEntries
                  )
                }
              />
            </TabPanel>

            <TabPanel value="monthly">
              <MonthlyTab
                selectedMonth={selectedMonth}
                onMonthChange={setSelectedMonth}
                selectedMonthYear={selectedMonthYear}
                onMonthYearChange={setSelectedMonthYear}
                entries={monthlyEntries}
                previousEntries={previousMonthEntries}
                activity={monthActivity}
                loading={loading}
                colorMap={colorMap}
                budgets={monthBudgets}
                guideCount={monthGuides.guided.size}
                onKeepGuides={handleKeepGuides}
                categoryOptions={categoryOptions}
                category={activeCategory}
                onCategoryChange={setCategory}
                onDelete={handleDelete}
                onEdit={openEdit}
                onSetBudgets={() => setShowBudgets(true)}
                onExport={() =>
                  handleExportImage(
                    "Monthly",
                    `${MONTHS[selectedMonth]} ${selectedMonthYear}`,
                    undefined,
                    activeCategory ? filterByCategory(monthlyEntries, activeCategory) : monthlyEntries,
                    activeCategory
                  )
                }
              />
            </TabPanel>

            <TabPanel value="yearly">
              <YearlyTab
                selectedYear={selectedYear}
                onYearChange={setSelectedYear}
                yearList={yearList}
                entries={entries}
                monthlyTotals={monthlyTotals}
                colorMap={colorMap}
                categoryOptions={categoryOptions}
                category={activeCategory}
                onCategoryChange={setCategory}
                onExport={() =>
                  handleExportImage(
                    "Yearly",
                    String(selectedYear),
                    undefined,
                    activeCategory ? filterByCategory(entries, activeCategory) : entries,
                    activeCategory
                  )
                }
              />
            </TabPanel>

            <TabPanel value="savings">
              <SavingsTab
                status={savings.status}
                goals={goalRows}
                totalSaved={totalSaved(savings.entries)}
                unassigned={unassignedSavings(savings.entries)}
                onNewGoal={() => {
                  setEditingGoal(null);
                  setShowGoal(true);
                }}
                onEditGoal={(goal) => {
                  setEditingGoal(goal);
                  setShowGoal(true);
                }}
                onDeleteGoal={handleDeleteGoal}
                onContribute={openContribution}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </div>

      <AddEntryModal
        open={showCreate}
        onClose={closeEntryForm}
        editing={editingEntry}
        onUpdate={handleUpdateEntry}
        // The picked day only means something while it is on screen; from the
        // Monthly or Yearly tab the natural default is today.
        defaultDate={activeTab === "daily" ? selectedDate : todayISO()}
        categories={allCategories}
        goals={savings.goals}
        goalsReady={savings.status === "ready"}
        preset={entryPreset}
        onSubmit={handleCreateEntry}
      />

      <GoalModal
        open={showGoal}
        onClose={() => setShowGoal(false)}
        editing={editingGoal}
        onSubmit={handleCreateGoal}
        onUpdate={handleUpdateGoal}
      />

      <SetBudgetsModal
        open={showBudgets}
        onClose={() => setShowBudgets(false)}
        monthLabel={`${MONTHS[selectedMonth]} ${selectedMonthYear}`}
        categories={allCategories.expense}
        limits={monthLimits}
        guides={monthGuides.limits}
        onSave={(category, amount) => saveBudget(category, selectedMonthPrefix, amount)}
      />

      <RecurringRulesModal
        open={showRecurring}
        onClose={() => setShowRecurring(false)}
        target="expense"
        title="Recurring entries"
        emptyHint="No repeating entries yet. Pick a Repeat option when adding one."
        renderSummary={(rule) => {
          const kind = rule.kind ?? "expense";
          return (
            <span className="flex items-center gap-2">
              <span className="truncate">{rule.description || rule.category}</span>
              <span className={`shrink-0 font-semibold ${KIND_TEXT_COLORS[kind]}`}>
                {fmtEntry({ kind, amount: rule.amount ?? 0 })}
              </span>
            </span>
          );
        }}
      />

      <ManageCategoriesModal
        open={showManageCategories}
        onClose={() => setShowManageCategories(false)}
        customCategories={customCategories}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
      />
    </PageContainer>
  );
}
