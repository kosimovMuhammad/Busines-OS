"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Check, Download, FileUp, Loader2 } from "lucide-react";
import { useImportContactsMutation } from "@/lib/api/contacts.api";
import { intlLocale } from "@/lib/chat/format";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/shared/stat-card";
import { cn } from "@/lib/utils";

// The API reads the columns by position (first row = header): FirstName, LastName, Email, Phone, Position, CompanyName, Notes.
const TARGETS = ["firstName", "lastName", "fullName", "email", "phone", "position", "company", "notes", "skip"] as const;
type Target = (typeof TARGETS)[number];
type Step = 1 | 2 | 3 | 4;
type Problem = { row: number; value: string; key: "noName" | "phone" | "email" };

/** RFC 4180-ish CSV: quotes, doubled quotes, commas / semicolons, CRLF. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/** Header words in Russian, Tajik and English that point at a field. */
export function guessTarget(header: string): Target {
  const h = header.trim().toLowerCase();
  if (/^(имя и фамилия|фио|full ?name|name|ном|ному насаб|контакт)$/.test(h)) return "fullName";
  if (/^(имя|first ?name|given)/.test(h)) return "firstName";
  if (/^(фамилия|last ?name|surname|насаб)/.test(h)) return "lastName";
  if (/(e-?mail|почта|почтаи)/.test(h)) return "email";
  if (/(телефон|phone|mobile|тел\b|рақам)/.test(h)) return "phone";
  if (/(должность|position|title|вазифа|job)/.test(h)) return "position";
  if (/(компания|organization|company|ширкат|org)/.test(h)) return "company";
  if (/(заметк|note|comment|комментар|қайд)/.test(h)) return "notes";
  return "skip";
}

const csvField = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Design D13e–f: file → map columns → check → import, then what was created, skipped and why. */
export function ContactImportWizard() {
  const t = useTranslations("pages.contacts.importWizard");
  const locale = intlLocale(useLocale());
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>(1);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<Target[]>([]);
  const [auto, setAuto] = useState<boolean[]>([]);
  const [result, setResult] = useState<{ importedCount: number; skippedCount: number; errors?: { rowNumber: number; message: string }[] } | null>(null);
  const [importContacts, { isLoading }] = useImportContactsMutation();
  const num = (n: number) => new Intl.NumberFormat(locale).format(n);

  const header = rows[0] ?? [];
  const body = rows.slice(1);

  const onFile = async (file: File) => {
    const parsed = parseCsv(await file.text());
    setFileName(file.name);
    setRows(parsed);
    const guesses = (parsed[0] ?? []).map(guessTarget);
    setMap(guesses);
    setAuto(guesses.map((g) => g !== "skip"));
    setStep(2);
  };

  // each data row in the API's column order
  const built = useMemo(() => {
    const col = (target: Target) => map.indexOf(target);
    return body.map((r) => {
      const get = (target: Target) => (col(target) >= 0 ? (r[col(target)] ?? "").trim() : "");
      let first = get("firstName");
      let last = get("lastName");
      const full = get("fullName");
      if (full && !first) {
        const [f, ...rest] = full.split(/\s+/);
        first = f;
        last = last || rest.join(" ");
      }
      return { first, last, email: get("email"), phone: get("phone"), position: get("position"), company: get("company"), notes: get("notes") };
    });
  }, [body, map]);

  const problems: Problem[] = useMemo(() => {
    const out: Problem[] = [];
    built.forEach((c, i) => {
      const row = i + 2;
      if (!c.first) out.push({ row, value: c.phone || c.email || "—", key: "noName" });
      const digits = c.phone.replace(/\D/g, "");
      if (c.phone && digits.length < 9) out.push({ row, value: c.phone, key: "phone" });
      if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) out.push({ row, value: c.email, key: "email" });
    });
    return out;
  }, [built]);

  const run = async () => {
    const lines = ["FirstName,LastName,Email,Phone,Position,CompanyName,Notes"];
    for (const c of built) lines.push([c.first, c.last, c.email, c.phone, c.position, c.company, c.notes].map(csvField).join(","));
    const form = new FormData();
    form.append("file", new Blob([lines.join("\n")], { type: "text/csv" }), fileName.replace(/\.\w+$/, "") + ".csv");
    try {
      const res = await importContacts(form).unwrap();
      setResult(res);
      setStep(4);
    } catch {
      // errorToastMiddleware shows it
    }
  };

  const downloadProblems = () => {
    const lines = ["row,value,problem", ...problems.map((p) => [String(p.row), p.value, t(`problem.${p.key}`)].map(csvField).join(","))];
    const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "import-problems.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const steps = [t("steps.file"), t("steps.map"), t("steps.check"), t("steps.import")];

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-4 gap-2">
        {steps.map((label, i) => {
          const n = (i + 1) as Step;
          return (
            <li key={label} className="min-w-0">
              <span className={cn("block h-0.5 rounded-full", n <= step ? "bg-accent-primary" : "bg-border-strong")} />
              <span className={cn("mt-1.5 block truncate text-[11px]", n === step ? "font-medium text-accent-text" : n < step ? "text-text-secondary" : "text-text-tertiary")}>
                {n < step ? "✓" : `${n} ·`} {label}
              </span>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-[10px] border border-dashed border-border-strong bg-surface px-6 py-14 text-center hover:bg-fill"
        >
          <FileUp className="size-5 text-text-secondary" />
          <span className="text-[14px] font-medium text-text-primary">{t("pick")}</span>
          <span className="text-[12px] text-text-secondary">{t("pickHint")}</span>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.target.value = "";
            }}
          />
        </button>
      )}

      {step === 2 && (
        <>
          <p className="text-[13px] text-text-secondary">
            {fileName} · {t("rows", { count: body.length })}
          </p>
          <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
                <tr>
                  <th className="h-9 px-3 font-medium">{t("colFile")}</th>
                  <th className="h-9 px-3 font-medium">{t("colExample")}</th>
                  <th className="h-9 px-3 font-medium">{t("colField")}</th>
                  <th className="h-9 px-3" />
                </tr>
              </thead>
              <tbody>
                {header.map((h, i) => (
                  <tr key={i} className="border-b border-border-soft last:border-0">
                    <td className="h-11 px-3 font-medium text-text-primary">{h || `#${i + 1}`}</td>
                    <td className="max-w-[220px] truncate px-3 text-text-secondary">{body[0]?.[i] ?? ""}</td>
                    <td className="px-3">
                      <select
                        value={map[i]}
                        onChange={(e) => {
                          const next = [...map];
                          next[i] = e.target.value as Target;
                          setMap(next);
                          setAuto((a) => a.map((v, j) => (j === i ? false : v)));
                        }}
                        className={cn(
                          "h-8 rounded-md border bg-surface px-2 text-[13px] focus:border-accent-primary focus:outline-none",
                          map[i] === "skip" ? "border-border-subtle text-text-tertiary" : "border-border-strong text-text-primary"
                        )}
                      >
                        {TARGETS.map((x) => (
                          <option key={x} value={x}>
                            {t(`targets.${x}`)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 text-right text-[12px] text-success">{auto[i] && <span className="inline-flex items-center gap-1"><Check className="size-3" />{t("auto")}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rounded-md border border-border-subtle bg-fill/60 px-3 py-2 text-[12px] text-text-secondary">{t("dupes")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}>
              {t("back")}
            </Button>
            <Button onClick={() => setStep(3)} disabled={!map.some((m) => m === "firstName" || m === "fullName")}>
              {t("checkRows", { count: body.length })}
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-2">
            <StatCard label={t("ready")} value={num(body.length - new Set(problems.filter((p) => p.key === "noName").map((p) => p.row)).size)} />
            <StatCard label={t("withProblems")} value={num(new Set(problems.map((p) => p.row)).size)} hint={t("problemsHint")} />
          </div>
          {problems.length > 0 && <ProblemTable problems={problems.slice(0, 50)} />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(2)}>
              {t("back")}
            </Button>
            <Button onClick={run} disabled={isLoading}>
              {isLoading && <Loader2 className="size-3.5 animate-spin" />}
              {t("run")}
            </Button>
          </div>
        </>
      )}

      {step === 4 && result && (
        <>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-3">
            <StatCard label={t("created")} value={num(result.importedCount)} />
            <StatCard label={t("skipped")} value={num(result.skippedCount)} hint={t("skippedHint")} />
            <StatCard label={t("failed")} value={num(result.errors?.length ?? 0)} hint={t("failedHint")} />
          </div>
          {problems.length > 0 && <ProblemTable problems={problems.slice(0, 50)} />}
          <div className="flex justify-between gap-2">
            {problems.length > 0 ? (
              <Button variant="outline" onClick={downloadProblems}>
                <Download className="size-3.5" />
                {t("download", { count: problems.length })}
              </Button>
            ) : (
              <span />
            )}
            <Link href="/contacts" className="inline-flex h-8 items-center rounded-md bg-accent-primary px-3 text-[13px] font-medium text-primary-foreground hover:bg-accent-hover">
              {t("open")}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function ProblemTable({ problems }: { problems: Problem[] }) {
  const t = useTranslations("pages.contacts.importWizard");
  return (
    <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
      <table className="w-full text-[13px]">
        <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
          <tr>
            <th className="h-9 w-20 px-3 font-medium">{t("colRow")}</th>
            <th className="h-9 px-3 font-medium">{t("colValue")}</th>
            <th className="h-9 px-3 font-medium">{t("colProblem")}</th>
          </tr>
        </thead>
        <tbody>
          {problems.map((p, i) => (
            <tr key={i} className="border-b border-border-soft last:border-0">
              <td className="h-9 px-3 text-text-secondary tabular-nums">{p.row}</td>
              <td className="px-3 font-mono text-[12px] text-text-primary">{p.value}</td>
              <td className="px-3 text-warning">{t(`problem.${p.key}`)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
