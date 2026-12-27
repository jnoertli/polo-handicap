import { CATEGORY_LABEL, formatHcp } from "@/lib/text";
import type { HistoryEntry } from "@/lib/history";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** Aufklappbarer Verlauf einer Länderkarte. Nur für eingeloggte Nutzer rendern (enthält Werte). */
export default function HandicapHistory({ history }: { history: { category: string; entries: HistoryEntry[] }[] }) {
  const rows = history.filter((h) => h.entries.length > 1);
  if (!rows.length) return null;
  const now = new Date();
  return (
    <details className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-slate-700">History</summary>
      <div className="mt-2 space-y-3">
        {rows.map((h) => (
          <div key={h.category}>
            {(CATEGORY_LABEL[h.category] || rows.length > 1) && <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{CATEGORY_LABEL[h.category] || "Handicap"}</p>}
            <ul className="mt-1 space-y-1">
              {h.entries.map((e, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="w-24 shrink-0 text-slate-500">{fmt(e.date)}</span>
                  <span className="font-bold text-brand">{formatHcp(e.value, e.status)}</span>
                  {e.temporary && <span className="text-xs text-slate-500">temporary</span>}
                  {e.date > now && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">announced</span>}
                  {e.manual && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">manual update</span>}
                  <span className="break-all text-xs text-slate-400">{e.sourceFile}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="text-xs text-slate-400">Dates are “valid from” of each list. Consecutive lists with the same value are shown once.</p>
      </div>
    </details>
  );
}
