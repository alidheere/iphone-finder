"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import type { Listing, SearchDoc, SearchParams } from "@/lib/types";
import Dashboard from "./Dashboard";
import SearchForm from "./SearchForm";
import Results from "./Results";
import History from "./History";
import Progress from "./Progress";

export interface DashData {
  searches: number; totalProducts: number; countriesSearched: number; verified: number; unavailable: number;
  cheapest: Listing | null; activity: { agent: string; message: string; at: string }[];
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

export default function App() {
  const [dash, setDash] = useState<DashData | null>(null);
  const [history, setHistory] = useState<SearchDoc[]>([]);
  const [active, setActive] = useState<SearchDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(async () => {
    try {
      const [d, h] = await Promise.all([json<DashData>("/api/dashboard"), json<{ searches: SearchDoc[] }>("/api/search")]);
      setDash(d); setHistory(h.searches);
    } catch (e) { toast.error((e as Error).message); }
  }, []);

  useEffect(() => { refresh(); return () => clearTimeout(timer.current); }, [refresh]);

  const poll = useCallback(async (id: string, announce = true) => {
    try {
      const { search } = await json<{ search: SearchDoc }>(`/api/search/${id}`);
      setActive(search);
      if (search.status === "completed") {
        setBusy(false);
        if (announce) toast.success("Search complete");
        refresh();
        return;
      }
      if (search.status === "failed") {
        setBusy(false);
        toast.error(search.error ?? "The search failed");
        refresh();
        return;
      }
      setBusy(true);
      timer.current = setTimeout(() => poll(id, announce), 2500);
    } catch (e) {
      setBusy(false);
      toast.error((e as Error).message);
    }
  }, [refresh]);

  const start = async (params: SearchParams) => {
    setBusy(true); setActive(null);
    try {
      const { id } = await json<{ id: string }>("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(params) });
      toast.message("Search started. The agents are working.");
      poll(id);
    } catch (e) { setBusy(false); toast.error((e as Error).message); }
  };

  const open = async (id: string) => {
    clearTimeout(timer.current);
    try {
      const { search } = await json<{ search: SearchDoc }>(`/api/search/${id}`);
      setActive(search);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (search.status === "queued" || search.status === "running") {
        poll(id, false);
      } else {
        setBusy(false);
      }
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <header className="flex items-center gap-2 text-sm font-medium">
        <Smartphone className="h-5 w-5 text-accent" aria-hidden /> iPhone Price Finder
      </header>
      <h1 className="mt-8 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">The lowest iPhone prices, checked across five countries.</h1>
      <p className="mt-4 max-w-xl text-lg text-sub">Every listing comes from a live Google search. Prices stay in their original currency and links are checked before you see them.</p>

      <div className="mt-10"><SearchForm busy={busy} onSearch={start} /></div>
      <div className="mt-8"><Dashboard data={dash} /></div>

      {busy && <div className="mt-8"><Progress doc={active} /></div>}
      {active && !busy && active.status === "completed" && <div className="mt-8"><Results doc={active} /></div>}
      {active?.status === "failed" && !busy && (
        <div role="alert" className="mt-8 rounded-card bg-white p-6 text-sm">
          <p className="font-medium">This search did not finish.</p>
          <p className="mt-1 text-sub">{active.error ?? "Check your API keys and that the Inngest dev server is running, then try again."}</p>
        </div>
      )}

      <div className="mt-10"><History items={history} activeId={active?._id} onOpen={open} /></div>
    </main>
  );
}
