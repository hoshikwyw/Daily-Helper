"use client";

import { useRef, useState } from "react";
import { Alert, Badge, Button, Card, CardContent, CardHeader, Checkbox } from "@kwyw/kayv-glass-ui";
import { toast } from "@/lib/toast";
import { getSession } from "@/lib/api/auth";
import { restoreBackup, type TableReport } from "@/lib/api/restore";
import { summarizeBackup, type BackupFile } from "@/lib/backup";
import { isForeignBackup, parseBackup, planRestore, planSize } from "@/lib/restore";
import { FieldLabel } from "@/components/ui/label";

// Written for the person using the app. A restore adds and updates; it never
// deletes, so the worst a wrong file can do is add rows they then remove.

type Picked = { name: string; file: BackupFile; foreign: boolean; rows: number };

export function RestoreCard() {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [adopt, setAdopt] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<TableReport[] | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    try {
      const parsed = parseBackup(await chosen.text());
      if (!parsed.ok) {
        toast({ title: "Can't use that file", description: parsed.message, variant: "danger" });
        return;
      }
      const session = await getSession();
      const foreign = isForeignBackup(parsed.file, session?.user.email);
      setAdopt(false);
      setReport(null);
      setPicked({
        name: chosen.name,
        file: parsed.file,
        foreign,
        rows: planSize(planRestore(parsed.file, session?.user.id ?? "")),
      });
    } catch (err) {
      console.error("Couldn't read the backup file", err);
      toast({ title: "Can't use that file", description: "It could not be read.", variant: "danger" });
    }
  }

  async function handleRestore() {
    if (!picked || (picked.foreign && !adopt)) return;
    setProgress({ done: 0, total: picked.rows });
    let result: Awaited<ReturnType<typeof restoreBackup>>;
    try {
      // A foreign file's rows get fresh ids: the originals may still exist
      // under the other account, where they can be neither seen nor reused.
      result = await restoreBackup(picked.file, { adopt: picked.foreign }, (done, total) =>
        setProgress({ done, total })
      );
    } catch (err) {
      console.error("Restore failed", err);
      result = { ok: false, message: "Something went wrong part-way. What was written stays; try again." };
    }
    setProgress(null);
    if (!result.ok) {
      toast({ title: "Couldn't restore", description: result.message, variant: "danger" });
      return;
    }
    setReport(result.tables);
    const written = result.tables.reduce((n, t) => n + t.written, 0);
    const failed = result.tables.filter((t) => t.error);
    toast({
      title: failed.length ? `Restored ${written} records, with problems` : `Restored ${written} records`,
      description: failed.length
        ? `${failed.map((t) => t.label).join(", ")} did not finish; see the list below.`
        : "Reload to see everything in place.",
      variant: failed.length ? "warning" : "success",
    });
  }

  const summary = picked ? summarizeBackup(picked.file) : null;
  const canRestore = !!picked && picked.rows > 0 && (!picked.foreign || adopt) && progress === null;

  return (
    <Card variant="elevated">
      <CardHeader title="Restore from a backup" description="Puts a backup file's records back into this account." />
      <CardContent>
        <div className="space-y-4">
          <p className="text-sm text-slate-400">
            Adds what is missing and updates what is already here, matched by each record&apos;s id. Nothing
            is deleted, so restoring the same file twice changes nothing. My World rewards are not copied:
            the database awards them again from the habits, tasks, and savings it receives.
          </p>

          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFile}
            aria-label="Choose a backup file"
          />
          <Button variant="secondary" onClick={() => input.current?.click()} disabled={progress !== null}>
            Choose backup file
          </Button>

          {picked && summary && (
            <div className="rounded-lg border border-white/10 bg-white/5 p-3 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm text-slate-100 truncate min-w-0 flex-1">{picked.name}</p>
                <Badge size="sm" variant="default">
                  {new Date(picked.file.exported_at).toLocaleString()}
                </Badge>
              </div>
              <div>
                <FieldLabel mb="1">Contains</FieldLabel>
                <p className="text-sm text-slate-300">
                  {summary.parts.length ? summary.parts.join(", ") : "No records."}
                </p>
                {picked.file.missing.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    The exporting database did not have: {picked.file.missing.join(", ")}.
                  </p>
                )}
              </div>

              {picked.foreign && (
                <Alert variant="warning" title="From a different account">
                  <p className="mb-2">
                    This backup was exported by {picked.file.account}. Its records would become yours, as
                    new copies.
                  </p>
                  <Checkbox
                    checked={adopt}
                    onChange={(e) => setAdopt(e.target.checked)}
                    label="I understand; add it to my account"
                  />
                </Alert>
              )}

              <Button variant="primary" onClick={handleRestore} disabled={!canRestore} isLoading={progress !== null}>
                {progress ? `Restoring ${progress.done} of ${progress.total}…` : `Restore ${picked.rows} records`}
              </Button>
            </div>
          )}

          {report && (
            <div>
              <FieldLabel>Result</FieldLabel>
              <ul className="space-y-1.5">
                {report.map((t) => (
                  <li key={t.table} className="flex items-start gap-3 rounded-lg bg-white/5 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="text-slate-200">{t.label}</span>
                      {t.error && (
                        <span className="block text-xs text-slate-400 mt-0.5">
                          {t.schema ? "The database needs updating first: apply the files in supabase/migrations." : t.error}
                        </span>
                      )}
                    </span>
                    <Badge size="sm" variant={t.error ? (t.written > 0 ? "warning" : "danger") : "success"}>
                      {t.written} written
                    </Badge>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => window.location.reload()}>
                Reload the app
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
