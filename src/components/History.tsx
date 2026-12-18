import { ChevronRight } from "lucide-react";
import type { SearchDoc } from "@/lib/types";
import { timeAgo } from "./util";

export default function History({ items, activeId, onOpen }: { items: SearchDoc[]; activeId?: string; onOpen: (id: string) => void }) {
  return (
    <section aria-label="Search history">
      <h2 className="mb-3 text-xl font-semibold tracking-tight">Search history</h2>
      {items.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-sub">Your saved searches will appear here.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card bg-white shadow-sm">
          {items.map((s) => (
            <li key={s._id}>
              <button onClick={() => onOpen(s._id)} className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-mist ${s._id === activeId ? "bg-mist" : ""}`}>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {s.params.searchMode === "all"
                      ? "All iPhone 13–17 models"
                      : s.params.model}{" "}
                    {s.params.storage}
                  </div>
                  <div className="truncate text-xs text-sub">
                    {s.params.countries.map((c) => c.toUpperCase()).join(", ")}, {s.params.conditions.join(", ")}
                    {s.stats ? `, ${s.stats.totalFound} found` : ""}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs text-sub">
                  <span className={s.status === "failed" ? "text-red-600" : ""}>{s.status === "completed" ? timeAgo(s.createdAt) : s.status}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
