
import { createHash } from "node:crypto";

import {
  COUNTRIES,
  COUNTRY_NAME,
  IPHONE_13_TO_17,
  isAllModelSearch,
  type BreakdownRow,
  type Condition,
  type Listing,
  type Results,
  type SearchParams,
  type Stats,
  type Verification,
} from "./types";

import { parsePrice } from "./price";

import {
  acceptTitle,
  detectCondition,
  identifyModel,
  normalizeStorage,
} from "./match";

import {
  serperSearch,
  serperShopping,
} from "./serper";

/* ---------------- Concurrency Pool ---------------- */

async function pool<T>(
  items: T[],
  size: number,
  fn: (x: T) => Promise<void>,
) {
  let i = 0;

  await Promise.all(
    Array.from(
      { length: Math.min(size, items.length) },
      async () => {
        while (i < items.length) {
          const item = items[i++];

          await fn(item);
        }
      },
    ),
  );
}

/* ---------------- Helpers ---------------- */

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

const registrable = (h: string) =>
  h.split(".").slice(-2).join(".");

const isGoogle = (u: string) =>
  /(^|\.)google\./.test(host(u));

const id = (...p: (string | number)[]) =>
  createHash("sha1")
    .update(p.join("|"))
    .digest("hex")
    .slice(0, 16);

const CONDITION_TERMS: Record<
  string,
  Record<Condition, string>
> = {
  en: {
    new: "new",
    used: "used",
    refurbished: "refurbished",
  },

  "zh-cn": {
    new: "全新",
    used: "二手",
    refurbished: "官翻",
  },
};

/* ---------------- Search Agent ---------------- */

export async function collectListings(p: SearchParams) {
  const notes: string[] = [];
  const out: Listing[] = [];

  const catalog = isAllModelSearch(p)
    ? IPHONE_13_TO_17
    : [p.model];

  const allModels = isAllModelSearch(p);

  const jobs = (
    allModels ? [undefined] : catalog
  ).flatMap((model) =>
    p.countries.flatMap((code) => {
      const country = COUNTRIES.find(
        (c) => c.code === code,
      );

      if (!country) return [];

      return p.conditions.map((condition) => ({
        model,
        country,
        condition,
      }));
    }),
  );

  await pool(jobs, 5, async ({
    model,
    country,
    condition,
  }) => {
    const term =
      (CONDITION_TERMS[country.hl] ??
        CONDITION_TERMS.en)[condition];

    const q = allModels
      ? [
          "iPhone",
          "13",
          "14",
          "15",
          "16",
          "17",
          p.storage,
          term,
        ]
          .filter(Boolean)
          .join(" ")
      : [model, p.storage, term]
          .filter(Boolean)
          .join(" ");

    try {
      const [shop, organic] = await Promise.all([
        serperShopping(
          q,
          country.code,
          country.hl,
        ),

        serperSearch(
          q,
          country.code,
          country.hl,
        ),
      ]);

      let kept = 0;

      /* Shopping Results */

      for (const item of shop) {
        const price = parsePrice(
          item.price ?? "",
          country.code,
        );

        if (!price || !item.link) continue;

        const matchedModel = allModels
          ? identifyModel(item.title, catalog)
          : model;

        if (!matchedModel) continue;

        const listingParams = {
          ...p,
          model: matchedModel,
        };

        if (
          !acceptTitle(item.title, listingParams)
        ) {
          continue;
        }

        out.push({
          id: id(
            item.link,
            item.price ?? "",
          ),

          title: item.title,
          model: matchedModel,

          storage: normalizeStorage(
            item.title,
          ),

          condition: detectCondition(
            item.title,
            condition,
          ),

          priceAmount: price.amount,
          currency: price.currency,

          currencyAssumed:
            price.assumed || undefined,

          priceText: item.price!,

          country: country.code,

          seller:
            item.source ?? host(item.link),

          url: item.link,
          imageUrl: item.imageUrl,

          source: "shopping",

          rank: item.position ?? out.length,

          flags: [],
        });

        kept++;
      }

      /* Organic Results */

      for (const item of organic) {
        const match =
          `${item.title} ${item.snippet ?? ""}`.match(
            /(US\$|CN¥|SS£|£|€|\$|¥|￥|AED\s?|SSP\s?)\s?\d[\d.,]*/,
          );

        const price =
          match &&
          parsePrice(
            match[0],
            country.code,
          );

        if (!price || !item.link) continue;

        const matchedModel = allModels
          ? identifyModel(item.title, catalog)
          : model;

        if (!matchedModel) continue;

        const listingParams = {
          ...p,
          model: matchedModel,
        };

        if (
          !acceptTitle(item.title, listingParams)
        ) {
          continue;
        }

        out.push({
          id: id(
            item.link,
            match![0],
          ),

          title: item.title,
          model: matchedModel,

          storage: normalizeStorage(
            item.title,
          ),

          condition: detectCondition(
            item.title,
            condition,
          ),

          priceAmount: price.amount,
          currency: price.currency,

          currencyAssumed:
            price.assumed || undefined,

          priceText: match![0].trim(),

          country: country.code,

          seller: host(item.link),

          url: item.link,

          listedAt: item.date,

          source: "organic",

          rank: 1000 + (
            item.position ?? out.length
          ),

          flags: [],
        });

        kept++;
      }

      if (!kept) {
        notes.push(
          `${model ?? "iPhone 13–17"} - ${country.name} (${condition}): no matching priced listings found.`,
        );
      }
    } catch (error) {
      notes.push(
        `${model ?? "iPhone 13–17"} - ${country.name} (${condition}): search failed - ${(error as Error).message}`,
      );
    }
  });

  return {
    listings: out,
    notes,
  };
}

/* ---------------- Compare Agent ---------------- */

const canonical = (listing: Listing) => {
  try {
    const url = new URL(listing.url);

    return (
      `${url.hostname}${url.pathname}` +
      `${isGoogle(listing.url) ? url.search : ""}` +
      `|${listing.currency}`
    );
  } catch {
    return listing.url;
  }
};

const median = (values: number[]) => {
  const sorted = [...values].sort(
    (a, b) => a - b,
  );

  return sorted[
    Math.floor(sorted.length / 2)
  ];
};

export function compareListings(
  listings: Listing[],
  p: SearchParams,
) {
  const seen = new Set<string>();

  /* Remove duplicates */

  const unique = listings.filter((listing) => {
    const key = canonical(listing);

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });

  /* Group similar products */

  const groups = new Map<string, Listing[]>();

  for (const listing of unique) {
    const key =
      `${listing.currency}|${listing.model}|` +
      `${listing.storage ?? ""}|${listing.condition}`;

    groups.set(key, [
      ...(groups.get(key) ?? []),
      listing,
    ]);
  }

  /* Detect unusually low prices */

  for (const group of groups.values()) {
    if (group.length < 4) continue;

    const med = median(
      group.map((x) => x.priceAmount),
    );

    for (const listing of group) {
      if (listing.priceAmount < med * 0.5) {
        listing.flags.push(
          "Price is far below the median for similar listings",
        );
      }
    }
  }

  /* Group by original currency */

  const byCurrency: Record<string, Listing[]> = {};

  for (const listing of unique) {
    (
      byCurrency[listing.currency] ??= []
    ).push(listing);
  }

  /* IMPORTANT:
     Do not filter by maxBudget.
     Return cheapest listings regardless of budget.
  */

  const candidates: Record<string, Listing[]> = {};

  for (const [currency, items] of Object.entries(
    byCurrency,
  )) {
    candidates[currency] = [...items]
      .sort(
        (a, b) =>
          a.priceAmount - b.priceAmount,
      )
      .slice(0, 40);
  }

  /* Country Breakdown */

  const rows = new Map<string, BreakdownRow>();

  for (const listing of unique) {
    const key =
      `${listing.country}|${listing.storage}|` +
      `${listing.condition}|${listing.currency}`;

    const row = rows.get(key);

    if (row) {
      row.count++;

      row.cheapest = Math.min(
        row.cheapest,
        listing.priceAmount,
      );
    } else {
      rows.set(key, {
        country: listing.country,

        storage:
          listing.storage ?? "Unspecified",

        condition: listing.condition,

        currency: listing.currency,

        count: 1,

        cheapest: listing.priceAmount,
      });
    }
  }

  return {
    unique,

    candidates,

    breakdown: [...rows.values()].sort(
      (a, b) =>
        a.country.localeCompare(b.country),
    ),
  };
}

/* ---------------- Verification Agent ---------------- */

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

export async function verifyLink(
  listing: Listing,
): Promise<Verification> {
  const verification: Verification = {
    status: "reachable",

    checkedAt: new Date().toISOString(),

    stockSignal: "none",

    notes: [],
  };

  if (listing.url.startsWith("http://")) {
    listing.flags.push(
      "Link is not HTTPS",
    );
  }

  if (isGoogle(listing.url)) {
    verification.status = "unverifiable";

    verification.notes.push(
      "Google Shopping page. The merchant page was not checked.",
    );

    return verification;
  }

  try {
    const response = await fetch(
      listing.url,
      {
        redirect: "follow",

        signal: AbortSignal.timeout(9000),

        headers: {
          "User-Agent": BROWSER_UA,

          Accept:
            "text/html,application/xhtml+xml",
        },
      },
    );

    verification.httpStatus = response.status;

    verification.finalUrl = response.url;

    if (
      registrable(host(response.url)) !==
      registrable(host(listing.url))
    ) {
      listing.flags.push(
        "Link redirects to a different domain",
      );
    }

    if (
      [401, 403, 429, 999].includes(
        response.status,
      )
    ) {
      verification.status = "blocked";

      verification.notes.push(
        "The site refused an automated check.",
      );
    } else if (response.status >= 400) {
      verification.status = "unavailable";

      verification.notes.push(
        `The page returned HTTP ${response.status}.`,
      );
    } else {
      const html = (
        await readLimited(
          response,
          300_000,
        )
      ).slice(0, 300_000);

      if (
        /schema\.org\/(OutOfStock|SoldOut|Discontinued)/i.test(
          html,
        ) ||
        /\b(out of stock|sold out|currently unavailable|no longer available)\b/i.test(
          html,
        )
      ) {
        verification.stockSignal =
          "out_of_stock";

        verification.notes.push(
          "The page mentions that the item is unavailable.",
        );
      } else if (
        /schema\.org\/InStock/i.test(html)
      ) {
        verification.stockSignal =
          "in_stock_markup";

        verification.notes.push(
          "The page's structured data lists it as in stock.",
        );
      }
    }
  } catch (error) {
    verification.status = "unavailable";

    verification.notes.push(
      `Could not connect: ${
        (error as Error).name === "TimeoutError"
          ? "timed out"
          : "network error"
      }.`,
    );
  }

  return verification;
}

/* ---------------- Read Limited HTML ---------------- */

async function readLimited(
  response: Response,
  max: number,
) {
  const reader = response.body?.getReader();

  if (!reader) return "";

  const decoder = new TextDecoder();

  let text = "";

  while (text.length < max) {
    const { done, value } =
      await reader.read();

    if (done) break;

    text += decoder.decode(
      value,
      { stream: true },
    );
  }

  reader.cancel().catch(() => {});

  return text;
}

/* ---------------- Verify Candidates ---------------- */

export async function verifyCandidates(
  candidates: Record<string, Listing[]>,
) {
  const all = Object.values(candidates)
    .flat()
    .slice(0, 40);

  await pool(all, 6, async (listing) => {
    listing.verification =
      await verifyLink(listing);
  });

  return candidates;
}

/* ---------------- Final Assembly ---------------- */

function cheapestPerModel(
  listings: Listing[],
) {
  const modelMap = new Map<string, Listing>();

  for (const listing of listings) {
    const modelKey = listing.model
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    const existing = modelMap.get(modelKey);

    if (
      !existing ||
      listing.priceAmount < existing.priceAmount
    ) {
      modelMap.set(
        modelKey,
        listing,
      );
    }
  }

  return [...modelMap.values()].sort(
    (a, b) =>
      a.priceAmount - b.priceAmount,
  );
}

/* ---------------- Finalize ---------------- */


export function finalize(
  p: SearchParams,
  uniqueCount: number,
  candidates: Record<string, Listing[]>,
  breakdown: BreakdownRow[],
  notes: string[],
) {
  const groups: Record<string, Listing[]> = {};

  const rejected: Listing[] = [];

  let verified = 0;
  let blocked = 0;

  for (const [currency, listings] of Object.entries(candidates)) {
    const accepted: Listing[] = [];

    const sorted = [...listings].sort(
      (a, b) => a.priceAmount - b.priceAmount,
    );

    for (const listing of sorted) {
      const unavailable =
        listing.verification?.status === "unavailable";

      const outOfStock =
        listing.verification?.stockSignal === "out_of_stock";

      if (unavailable || outOfStock) {
        rejected.push(listing);
        continue;
      }

      if (accepted.length < 40) {
        accepted.push(listing);
      }
    }

    // Kala saar qiimaha lacag kasta gudaheeda.
    groups[currency] = isAllModelSearch(p)
      ? cheapestPerModel(accepted)
      : accepted.slice(0, 10);

    for (const listing of listings) {
      if (listing.verification?.status === "reachable") {
        verified++;
      }

      if (listing.verification?.status === "blocked") {
        blocked++;
      }
    }
  }

  // Soo qaado ilaa 10 natiijo lacag kasta.
  // Ha ku koobin USD ama lacagta form-ka laga doortay.
  const top10 = Object.values(groups).flatMap((items) =>
    items.slice(0, 10),
  );

  const stats: Stats = {
    totalFound: uniqueCount,
    countries: p.countries,
    verified,
    unavailable: rejected.length,
    blocked,
  };

  const results: Results = {
    primaryCurrency: p.currency,
    groups,
    top10,
    rejected,
    breakdown,
    notes,
  };

  return {
    stats,
    results,
  };
}

export { COUNTRY_NAME };
