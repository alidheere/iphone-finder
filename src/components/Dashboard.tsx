import { formatMoney } from "@/lib/price";
import { COUNTRY_NAME } from "@/lib/types";
import type { DashData } from "./App";
import { timeAgo } from "./util";

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="px-1 py-4 sm:px-6 sm:py-1">
      <div className="text-3xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 text-sm text-sub">{label}</div>
    </div>
  );
}

export default function Dashboard({ data }: { data: DashData | null }) {
  if (!data) return <div className="skeleton h-40 rounded-card" aria-label="Loading dashboard" />;
  const c = data.cheapest;
  return (
    <section aria-label="Dashboard" className="rounded-card bg-white p-5 shadow-sm sm:p-7">
      <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        <Stat value={data.totalProducts.toLocaleString()} label="Products found" />
        <Stat value={data.countriesSearched} label="Countries searched" />
        <Stat value={data.verified.toLocaleString()} label="Links reachable" />
        <Stat value={data.unavailable.toLocaleString()} label="Links unavailable" />
      </div>
      <div className="mt-5 grid gap-5 border-t border-line pt-5 md:grid-cols-2">
        <div>
          <h2 className="text-sm font-medium">Cheapest iPhone in your latest search</h2>
          {c ? (
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="mt-2 block rounded-xl bg-mist p-4 transition hover:bg-line">
              <div className="text-2xl font-semibold">{formatMoney(c.priceAmount, c.currency)}</div>
              <div className="mt-1 line-clamp-1 text-sm">{c.title}</div>
              <div className="text-xs text-sub">{c.seller}, {COUNTRY_NAME[c.country]}</div>
            </a>
          ) : <p className="mt-2 text-sm text-sub">Run a search to see the lowest price.</p>}
        </div>
        <div>
          <h2 className="text-sm font-medium">Recent activity</h2>
          {data.activity.length ? (
            <ul className="mt-2 space-y-2 text-sm">
              {data.activity.map((a, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span><span className="font-medium">{a.agent}.</span> <span className="text-sub">{a.message}</span></span>
                  <span className="shrink-0 text-xs text-sub">{timeAgo(a.at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-sub">Agent activity appears here once you search.</p>}
        </div>
      </div>
    </section>
  );
}
