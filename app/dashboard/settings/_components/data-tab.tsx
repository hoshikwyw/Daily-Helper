"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardHeader } from "@kwyw/kayv-glass-ui";
import { toast } from "@/lib/toast";
import { exportAll, exportMoney } from "@/lib/api/backup";
import { backupFilename, moneyCsv, summarizeBackup, TABLE_LABELS } from "@/lib/backup";
import { saveTextFile } from "@/lib/save-file";
import { FieldLabel } from "@/components/ui/label";
import { RestoreCard } from "./restore-card";

// Written for the person using the app. Exports are files they keep; nothing
// here changes what is stored.

const LAST_EXPORT_KEY = "kayv:last-export";

function readLastExport(): string | null {
  try {
    return window.localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function DataTab() {
  const [busy, setBusy] = useState<"json" | "csv" | null>(null);
  const [lastExport, setLastExport] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readLastExport()
  );

  function remember() {
    const now = new Date().toISOString();
    try {
      window.localStorage.setItem(LAST_EXPORT_KEY, now);
    } catch {
      // A blocked store only loses the "last exported" line.
    }
    setLastExport(now);
  }

  async function handleExportAll() {
    setBusy("json");
    const result = await exportAll();
    if (!result.ok) {
      setBusy(null);
      toast({ title: "Couldn't export", description: result.message, variant: "danger" });
      return;
    }
    const { file } = result;
    const text = JSON.stringify(file, null, 2);
    const outcome = await saveTextFile(backupFilename(new Date(), "json"), text, {
      title: "Kayv backup",
      mime: "application/json",
    });
    setBusy(null);
    if (outcome === "failed") {
      toast({ title: "Couldn't save the file", variant: "danger" });
      return;
    }
    if (outcome === "dismissed") return;
    remember();
    const { total, parts } = summarizeBackup(file);
    const skipped = file.missing.map((t) => TABLE_LABELS[t]);
    toast({
      title: `Exported ${total} records`,
      description: [parts.join(", "), skipped.length ? `Not in this database yet: ${skipped.join(", ")}.` : ""]
        .filter(Boolean)
        .join(". "),
      variant: "success",
    });
  }

  async function handleExportMoney() {
    setBusy("csv");
    const result = await exportMoney();
    if (!result.ok) {
      setBusy(null);
      toast({ title: "Couldn't export", description: result.message, variant: "danger" });
      return;
    }
    const { expenses, goals } = result;
    const outcome = await saveTextFile(backupFilename(new Date(), "csv", "kayv-money"), moneyCsv(expenses, goals), {
      title: "Kayv money",
      mime: "text/csv",
    });
    setBusy(null);
    if (outcome === "failed") {
      toast({ title: "Couldn't save the file", variant: "danger" });
      return;
    }
    if (outcome === "dismissed") return;
    remember();
    toast({ title: `Exported ${expenses.length} money entries`, variant: "success" });
  }

  return (
    <div className="space-y-6">
      <Card variant="elevated">
        <CardHeader title="Your data" description="Everything you have put in, as files you keep." />
        <CardContent>
          <div className="space-y-5">
            <div>
              <FieldLabel>Full backup</FieldLabel>
              <p className="text-sm text-slate-400 mb-3">
                One file with your tasks, projects, journal, money entries, categories, budgets, repeating
                rules, habits and their checks, savings goals, and My World profile and rewards. Readable by
                any text editor, and the card below restores from it.
              </p>
              <Button variant="primary" onClick={handleExportAll} isLoading={busy === "json"} disabled={busy !== null}>
                Export everything
              </Button>
            </div>

            <div>
              <FieldLabel>Money as a spreadsheet</FieldLabel>
              <p className="text-sm text-slate-400 mb-3">
                Every money entry as a CSV file: date, kind, amount, category, description, goal, and
                whether a repeating rule made it. Opens in Excel, Numbers, or Google Sheets.
              </p>
              <Button variant="secondary" onClick={handleExportMoney} isLoading={busy === "csv"} disabled={busy !== null}>
                Export money (CSV)
              </Button>
            </div>

            <p className="text-xs text-slate-500">
              {lastExport
                ? `Last exported ${new Date(lastExport).toLocaleString()} on this device.`
                : "Not exported from this device yet."}{" "}
              On the phone the file opens in the share sheet: pick Files, Drive, or any app to keep it.
            </p>
          </div>
        </CardContent>
      </Card>

      <RestoreCard />
    </div>
  );
}
