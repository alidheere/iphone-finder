
"use client";

import { useState } from "react";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ImageOff,
  ShieldQuestion,
  XCircle,
} from "lucide-react";

import { COUNTRY_NAME, type Listing } from "@/lib/types";
import { formatMoney } from "@/lib/price";

function Status({ l }: { l: Listing }) {
  const v = l.verification;

  const base =
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium";

  if (!v) {
    return (
      <span className={`${base} bg-mist text-sub`}>
        <ShieldQuestion className="h-3.5 w-3.5" aria-hidden />
        Not checked
      </span>
    );
  }

  const map = {
    reachable: [
      CheckCircle2,
      "Link reachable",
      "bg-blue-50 text-accent",
    ],
    blocked: [
      ShieldQuestion,
      "Check blocked by site",
      "bg-amber-50 text-amber-700",
    ],
    unverifiable: [
      ShieldQuestion,
      "Not verifiable",
      "bg-amber-50 text-amber-700",
    ],
    unavailable: [
      XCircle,
      "Link unavailable",
      "bg-red-50 text-red-700",
    ],
  } as const;

  const [Icon, text, cls] = map[v.status];

  return (
    <span
      className={`${base} ${cls}`}
      title={v.notes?.join(" ") || text}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {text}
    </span>
  );
}

export default function ProductCard({ l }: { l: Listing }) {
  const [imgOk, setImgOk] = useState(true);

  const stock = l.verification?.stockSignal;

  return (
    <article className="flex flex-col overflow-hidden rounded-card bg-white shadow-sm">
      {/* PRODUCT IMAGE */}
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-mist">
        {l.imageUrl && imgOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={l.imageUrl}
            alt={l.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => {
              console.log("[IMAGE LOADED]", l.title, l.imageUrl);
            }}
            onError={() => {
              console.error("[IMAGE FAILED]", l.title, l.imageUrl);
              setImgOk(false);
            }}
            className="h-full w-full object-contain p-4"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-sub">
            <ImageOff className="h-8 w-8" aria-hidden />
            <span className="text-xs">
              {l.imageUrl ? "Image unavailable" : "No image available"}
            </span>
          </div>
        )}

        <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-medium capitalize text-gray-700 shadow-sm">
          {l.condition}
        </span>
      </div>

      {/* PRODUCT DETAILS */}
      <div className="flex flex-1 flex-col p-5">
        {/* MODEL */}
        <div>
          <h3 className="font-medium leading-snug">
            {l.model}
            {l.storage ? `, ${l.storage}` : ""}
          </h3>

          <p className="mt-0.5 line-clamp-2 text-xs text-sub">
            {l.title}
          </p>
        </div>

        {/* PRICE AND CURRENCY */}
        <div className="mt-3 text-3xl font-semibold tracking-tight">
          {formatMoney(l.priceAmount, l.currency)}
        </div>

        <p className="text-xs text-sub">
          Listed as &ldquo;{l.priceText}&rdquo;
          {l.currencyAssumed
            ? ", currency assumed from the $ symbol"
            : ""}
        </p>

        {/* PRODUCT INFORMATION */}
        <dl className="mt-4 grid grid-cols-2 gap-y-3 text-sm">
          <div>
            <dt className="text-xs text-sub">Country</dt>
            <dd className="font-medium">
              {COUNTRY_NAME[l.country] ?? l.country}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-sub">Condition</dt>
            <dd className="font-medium capitalize">
              {l.condition}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-sub">Storage</dt>
            <dd className="font-medium">
              {l.storage || "Not specified"}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-sub">Seller</dt>
            <dd className="truncate font-medium" title={l.seller}>
              {l.seller}
            </dd>
          </div>
        </dl>

        {/* VERIFICATION */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Status l={l} />

          {l.flags?.map((f) => (
            <span
              key={f}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              {f}
            </span>
          ))}
        </div>

        {/* STOCK INFORMATION */}
        <p className="mt-2 text-xs text-sub">
          {stock === "in_stock_markup"
            ? "The page's data lists it as in stock. Confirm at checkout."
            : "Stock is not confirmed. A reachable link does not guarantee availability."}
        </p>

        {/* SELLER LINK */}
        <a
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-sm font-medium text-white transition hover:bg-[#0077ed]"
        >
          View listing
          <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      </div>
    </article>
  );
}
