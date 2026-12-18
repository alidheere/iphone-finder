"use client";
import { useMemo, useState } from "react";
import { COUNTRY_NAME, type Listing, type SearchDoc } from "@/lib/types";
import { formatMoney } from "@/lib/price";
import ProductCard from "./ProductCard";

type Sort = "price" | "newest" | "country";

function sortList(list: Listing[], by: Sort) {
  const a = [...list];
  if (by === "price") return a.sort((x, y) => x.priceAmount - y.priceAmount);
  if (by === "country") return a.sort((x, y) => COUNTRY_NAME[x.country].localeCompare(COUNTRY_NAME[y.country]) || x.priceAmount - y.priceAmount);
  // Google rarely exposes listing dates: listings with a date come first (newest first), the rest keep search order.
  const t = (l: Listing) => (l.listedAt ? Date.parse(l.listedAt) || 0 : 0);
  return a.sort((x, y) => t(y) - t(x) || x.rank - y.rank);
}

export default function Results({ doc }: { doc: SearchDoc }) {
  const r = doc.results;
  const currencies = useMemo(() => Object.keys(r?.groups ?? {}).filter((c) => r!.groups[c].length), [r]);
  const [cur, setCur] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("price");
  if (!r) {
    return (
      <p className="rounded-card bg-white p-6 text-sm text-sub">
        This search finished, but no result payload was saved. Try running it again.
      </p>
    );
  }

  const active = cur && currencies.includes(cur) ? cur : currencies.includes(r.primaryCurrency) ? r.primaryCurrency : currencies[0];
  const list = active ? sortList(r.groups[active], sort) : [];
  const allModels = doc.params.searchMode === "all";

  return (
    <section aria-label="Search results">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            {active
              ? allModels
                ? `Cheapest listing per model in ${active}`
                : `Cheapest listings in ${active}`
              : "No eligible listings"}
          </h2>
          <p className="mt-1 text-sm text-sub">{doc.params.model} {doc.params.storage}, {doc.stats?.totalFound ?? 0} unique listings found</p>
        </div>
        {active && (
          <label className="text-sm">
            <span className="mr-2 text-sub">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-full border border-line bg-white px-3 text-sm">
              <option value="price">Cheapest price</option>
              <option value="newest">Newest listing</option>
              <option value="country">Country</option>
            </select>
          </label>
        )}
      </div>

      {currencies.length > 1 && (
        <div role="tablist" aria-label="Currency" className="mt-4 flex flex-wrap gap-2">
          {currencies.map((c) => (
            <button key={c} role="tab" aria-selected={c === active} onClick={() => setCur(c)}
              className={`h-9 rounded-full px-4 text-sm transition ${c === active ? "bg-ink text-white" : "bg-white text-ink hover:bg-line"}`}>{c}</button>
          ))}
        </div>
      )}
      {active && active !== r.primaryCurrency && doc.params.maxBudget && (
        <p className="mt-3 text-xs text-sub">Your budget applies to {r.primaryCurrency} only, so it is not applied to {active} listings.</p>
      )}

      {active ? (
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((l) => <ProductCard key={l.id} l={l} />)}</div>
      ) : (
        <p className="mt-5 rounded-card bg-white p-6 text-sm text-sub">
          No matching listings were found. Try a broader storage option, more countries, or another condition.
        </p>
      )}

      {r.breakdown.length > 0 && (
        <details className="mt-8 rounded-card bg-white p-5 shadow-sm">
          <summary className="cursor-pointer text-sm font-medium">Breakdown by country, storage and condition</summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="text-xs text-sub"><tr><th className="pb-2 font-medium">Country</th><th className="font-medium">Storage</th><th className="font-medium">Condition</th><th className="font-medium">Listings</th><th className="text-right font-medium">Lowest</th></tr></thead>
              <tbody>
                {r.breakdown.map((b, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-2">{COUNTRY_NAME[b.country]}</td><td>{b.storage}</td><td className="capitalize">{b.condition}</td><td>{b.count}</td>
                    <td className="text-right">{formatMoney(b.cheapest, b.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {(r.rejected.length > 0 || r.notes.length > 0) && (
        <div className="mt-4 space-y-1 text-xs text-sub">
          {r.rejected.length > 0 && <p>{r.rejected.length} shortlisted listing(s) were removed because the link failed or the page said the item was unavailable.</p>}
          {r.notes.map((n, i) => <p key={i}>{n}</p>)}
        </div>
      )}
    </section>
  );
}
