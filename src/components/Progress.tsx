import { Check, Loader2 } from "lucide-react";
import type { SearchDoc } from "@/lib/types";

const STAGES = ["Supervisor", "Search Agent", "Compare Agent", "Verification Agent"];

export default function Progress({ doc }: { doc: SearchDoc | null }) {
  const seen = new Set(doc?.steps.map((s) => s.agent) ?? []);
  const latest = doc?.steps.slice(-1)[0];
  return (
    <section aria-live="polite" className="rounded-card bg-white p-6 shadow-sm">
      <h2 className="font-medium">Agents are working</h2>
      <p className="mt-1 text-sm text-sub">Searching Google, comparing listings and checking links. This usually takes under a minute.</p>
      <ul className="mt-4 space-y-2 text-sm">
        {STAGES.map((s) => {
          const done = seen.has(s) && s !== "Supervisor";
          return (
            <li key={s} className="flex items-center gap-2">
              {done ? <Check className="h-4 w-4 text-accent" aria-hidden /> : <Loader2 className="h-4 w-4 animate-spin text-sub" aria-hidden />}
              <span className={done ? "" : "text-sub"}>{s}</span>
            </li>
          );
        })}
      </ul>
      {latest && (
        <p className="mt-4 text-xs text-sub">
          {latest.agent}: {latest.message}
        </p>
      )}
      <div className="mt-5 grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>
    </section>
  );
}
