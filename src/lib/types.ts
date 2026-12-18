
export type Condition = "new" | "used" | "refurbished";

export type CountryCode = "us" | "gb" | "ae" | "cn" | "ss";

export type SearchMode = "single" | "all";

export const COUNTRIES: {
  code: CountryCode;
  name: string;
  hl: string;
}[] = [
  { code: "us", name: "United States", hl: "en" },
  { code: "gb", name: "United Kingdom", hl: "en" },
  { code: "ae", name: "UAE", hl: "en" },
  { code: "cn", name: "China", hl: "zh-cn" },
  { code: "ss", name: "South Sudan", hl: "en" },
];

export const COUNTRY_NAME = Object.fromEntries(
  COUNTRIES.map((country) => [
    country.code,
    country.name,
  ]),
) as Record<string, string>;

export const CURRENCIES = [
  "USD",
  "GBP",
  "AED",
  "CNY",
  "SSP",
  "EUR",
];

export const STORAGES = [
  "64GB",
  "128GB",
  "256GB",
  "512GB",
  "1TB",
  "2TB",
];

export const MODELS = [
  "iPhone 17 Pro Max",
  "iPhone 17 Pro",
  "iPhone Air",
  "iPhone 17",
  "iPhone 16e",
  "iPhone 16 Pro Max",
  "iPhone 16 Pro",
  "iPhone 16 Plus",
  "iPhone 16",
  "iPhone 15 Pro Max",
  "iPhone 15 Pro",
  "iPhone 15 Plus",
  "iPhone 15",
  "iPhone 14 Pro Max",
  "iPhone 14 Pro",
  "iPhone 14 Plus",
  "iPhone 14",
  "iPhone 13 Pro Max",
  "iPhone 13 Pro",
  "iPhone 13",
  "iPhone 13 mini",
  "iPhone 12 Pro Max",
  "iPhone 12 Pro",
  "iPhone 12",
  "iPhone SE",
];

/** iPhone 13 through iPhone 17, including iPhone Air. */
export const IPHONE_13_TO_17 = MODELS.filter(
  (model) =>
    /iPhone (1[3-7])/i.test(model) ||
    /^iPhone Air$/i.test(model),
);

export const isAllModelSearch = (
  p: Pick<SearchParams, "searchMode">,
) => p.searchMode === "all";

export interface SearchParams {
  searchMode?: SearchMode;
  model: string;
  storage?: string;
  conditions: Condition[];
  countries: CountryCode[];
  maxBudget?: number;
  currency: string;
}

export interface Verification {
  status:
    | "reachable"
    | "blocked"
    | "unverifiable"
    | "unavailable";

  httpStatus?: number;
  finalUrl?: string;
  checkedAt: string;

  stockSignal:
    | "in_stock_markup"
    | "out_of_stock"
    | "none";

  notes: string[];
}

export interface Listing {
  id: string;
  title: string;
  model: string;
  storage?: string;
  condition: Condition;

  priceAmount: number;
  currency: string;
  currencyAssumed?: boolean;
  priceText: string;

  country: CountryCode;
  seller: string;

  url: string;
  imageUrl?: string;
  listedAt?: string;

  source: "shopping" | "organic";
  rank: number;

  flags: string[];
  verification?: Verification;
}

export interface BreakdownRow {
  country: CountryCode;
  storage: string;
  condition: Condition;
  currency: string;
  count: number;
  cheapest: number;
}

export interface Results {
  primaryCurrency: string;
  groups: Record<string, Listing[]>;
  top10: Listing[];
  rejected: Listing[];
  breakdown: BreakdownRow[];
  notes: string[];
}

export interface Stats {
  totalFound: number;
  countries: CountryCode[];
  verified: number;
  unavailable: number;
  blocked: number;
}

export interface StepLog {
  agent: string;
  message: string;
  at: string;
}

export interface SearchDoc {
  _id: string;
  params: SearchParams;

  status:
    | "queued"
    | "running"
    | "completed"
    | "failed";

  steps: StepLog[];
  stats?: Stats;

  // All collected listings from MongoDB
  listings?: Listing[];

  // Final results from the agents
  results?: Results;

  error?: string;
  createdAt: string;
}
