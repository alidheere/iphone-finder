
"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import {
  COUNTRIES,
  CURRENCIES,
  IPHONE_13_TO_17,
  MODELS,
  STORAGES,
  type Condition,
  type CountryCode,
  type SearchParams,
} from "@/lib/types";

const CONDITIONS: Condition[] = ["new", "used", "refurbished"];

const ALL_MODELS = IPHONE_13_TO_17;

const label = "mb-1.5 block text-xs font-medium text-sub";

const field =
  "h-11 w-full rounded-xl border border-line bg-mist px-3 text-sm outline-none transition focus:border-accent focus:bg-white";

function Chip({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-9 rounded-full px-4 text-sm transition ${
        on
          ? "bg-ink text-white"
          : "bg-mist text-ink hover:bg-line"
      }`}
    >
      {children}
    </button>
  );
}

const toggle = <T,>(arr: T[], v: T) =>
  arr.includes(v)
    ? arr.filter((x) => x !== v)
    : [...arr, v];

export default function SearchForm({
  busy,
  onSearch,
}: {
  busy: boolean;
  onSearch: (p: SearchParams) => void;
}) {
  const [searchMode, setSearchMode] = useState<"single" | "all">(
    "single",
  );

  const [model, setModel] = useState("iPhone 16 Pro");
  const [storage, setStorage] = useState("256GB");
  const [conditions, setConditions] = useState<Condition[]>([
    "new",
    "refurbished",
  ]);
  const [countries, setCountries] = useState<CountryCode[]>([
    "us",
    "gb",
    "ae",
  ]);
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("USD");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      searchMode === "single" &&
      !/iphone/i.test(model)
    ) {
      return toast.error(
        "Enter an iPhone model, for example iPhone 16 Pro.",
      );
    }

    if (!conditions.length) {
      return toast.error("Choose at least one condition.");
    }

    if (!countries.length) {
      return toast.error("Choose at least one country.");
    }

    const maxBudget = budget ? Number(budget) : undefined;

    if (
      maxBudget !== undefined &&
      !(maxBudget > 0)
    ) {
      return toast.error(
        "Maximum budget must be a positive number.",
      );
    }

    onSearch({
      searchMode,
      model: searchMode === "all" ? "All iPhone models" : model.trim(),
      storage: storage || undefined,
      conditions,
      countries,
      maxBudget,
      currency,
    });
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-card bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-6">
        <label className={label}>Search type</label>

        <div className="flex flex-wrap gap-2">
          <Chip
            on={searchMode === "single"}
            onClick={() => setSearchMode("single")}
          >
            Single model
          </Chip>

          <Chip
            on={searchMode === "all"}
            onClick={() => setSearchMode("all")}
          >
            All models (iPhone 13–17)
          </Chip>
        </div>

        <p className="mt-2 text-xs text-sub">
          {searchMode === "single"
            ? "Search prices for one iPhone model."
            : `Search ${ALL_MODELS.length} different iPhone models from iPhone 13 to iPhone 17.`}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="model" className={label}>
            iPhone model
          </label>

          <input
            id="model"
            list="models"
            value={model}
            disabled={searchMode === "all"}
            onChange={(e) => setModel(e.target.value)}
            className={`${field} disabled:cursor-not-allowed disabled:opacity-50`}
          />

          <datalist id="models">
            {MODELS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor="storage" className={label}>
            Storage
          </label>

          <select
            id="storage"
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
            className={field}
          >
            <option value="">Any storage</option>
            {STORAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="budget" className={label}>
            Maximum budget (in the currency chosen)
          </label>

          <input
            id="budget"
            type="number"
            min="1"
            inputMode="decimal"
            placeholder="No limit"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className={field}
          />
        </div>

        <div>
          <label htmlFor="currency" className={label}>
            Compare in currency
          </label>

          <select
            id="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className={field}
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <fieldset>
          <legend className={label}>Condition</legend>

          <div className="flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <Chip
                key={c}
                on={conditions.includes(c)}
                onClick={() =>
                  setConditions(toggle(conditions, c))
                }
              >
                <span className="capitalize">{c}</span>
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Countries</legend>

          <div className="flex flex-wrap gap-2">
            {COUNTRIES.map((c) => (
              <Chip
                key={c.code}
                on={countries.includes(c.code)}
                onClick={() =>
                  setCountries(toggle(countries, c.code))
                }
              >
                {c.name}
              </Chip>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-xs text-sub">
          Each country is listed in its own currency. Results
          are only ranked against listings in the same
          currency, with no conversion.
        </p>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-8 text-base font-medium text-white transition hover:bg-[#0077ed] disabled:opacity-60 sm:w-auto"
        >
          {busy ? (
            <Loader2
              className="h-5 w-5 animate-spin"
              aria-hidden
            />
          ) : (
            <Search className="h-5 w-5" aria-hidden />
          )}

          {busy ? "Searching" : "Search prices"}
        </button>
      </div>
    </form>
  );
}
