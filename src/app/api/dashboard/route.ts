import { NextResponse } from "next/server";
import { connectDB, SearchModel } from "@/lib/db";
import type { Listing, Results, Stats, StepLog } from "@/lib/types";

type CompletedSearch = {
  stats?: Stats;
  results?: Results;
};

export async function GET() {
  try {
    await connectDB();
    const done = (await SearchModel.find(
      { status: "completed" },
      "-listings",
    )
      .sort({ createdAt: -1 })
      .limit(200)
      .lean()) as CompletedSearch[];

    const sum = (k: keyof Stats) =>
      done.reduce((n, d) => {
        const value = d.stats?.[k];
        return n + (typeof value === "number" ? value : 0);
      }, 0);

    const countries = new Set(
      done.flatMap((d) => d.stats?.countries ?? []),
    );

    let cheapest: Listing | null = null;
    for (const d of done) {
      const primary = d.results?.primaryCurrency;
      const group =
        (primary && d.results?.groups?.[primary]) ||
        Object.values(d.results?.groups ?? {})[0];
      if (group?.length) {
        cheapest = group[0];
        break;
      }
    }

    const latest = await SearchModel.findOne({}, "steps")
      .sort({ createdAt: -1 })
      .lean();

    const activity = (
      ((latest as { steps?: StepLog[] } | null)?.steps ?? []) as StepLog[]
    )
      .slice(-6)
      .reverse();

    return NextResponse.json({
      searches: done.length,
      totalProducts: sum("totalFound"),
      countriesSearched: countries.size,
      verified: sum("verified"),
      unavailable: sum("unavailable"),
      cheapest,
      activity,
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
