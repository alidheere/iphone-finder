
import type { Condition, SearchParams } from "./types";

const ACCESSORY =
  /\b(case|cover|charger|cable|protector|screen guard|holder|adapter|skin|strap|lens|tempered|stand|mount|dock|wallet|sleeve|box only|replacement|battery|for iphone|compatible|stickers?)\b/i;

const SUFFIXES = [
  "pro",
  "max",
  "plus",
  "mini",
  "air",
  "e",
];

const esc = (s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------------- Storage ---------------- */

export function normalizeStorage(
  raw?: string | null,
): string | undefined {
  const match = raw?.toLowerCase().match(/(\d+)\s?(gb|tb)/);

  if (!match) return undefined;

  const gb =
    match[2] === "tb"
      ? Number(match[1]) * 1024
      : Number(match[1]);

  return gb >= 1024
    ? `${gb / 1024}TB`
    : `${gb}GB`;
}

/* ---------------- Model Matching ---------------- */

export function matchesModel(
  title: string,
  model: string,
): boolean {
  const normalizedTitle = title
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");

  const words = model
    .toLowerCase()
    .trim()
    .replace(/[-_]+/g, " ")
    .split(/\s+/);

  if (!words.length) return false;

  let pattern = words.map(esc).join("\\s*");

  pattern = `\\b${pattern}(?![a-z0-9])`;

  // Prevent matching a standard model with a different version.
  for (const suffix of SUFFIXES) {
    if (!words.includes(suffix)) {
      pattern += `(?!\\s*${suffix}\\b)`;
    }
  }

  return new RegExp(pattern, "i").test(normalizedTitle);
}

/** Picks the most specific catalog model mentioned in a listing title. */
export function identifyModel(
  title: string,
  catalog: string[],
): string | undefined {
  const ranked = [...catalog].sort((a, b) => b.length - a.length);
  for (const model of ranked) {
    if (matchesModel(title, model)) return model;
  }
  return undefined;
}

/* ---------------- Condition Detection ---------------- */

export function detectCondition(
  title: string,
  fallback: Condition,
): Condition {
  if (
    /\b(refurbished|refurb|renewed|certified refurbished)\b|官翻|翻新/i.test(
      title,
    )
  ) {
    return "refurbished";
  }

  if (
    /\b(used|pre-?owned|second[- ]hand|open box)\b|二手/i.test(
      title,
    )
  ) {
    return "used";
  }

  return fallback;
}

/* ---------------- Listing Validation ---------------- */

export function acceptTitle(
  title: string,
  p: SearchParams,
): boolean {
  if (!title || ACCESSORY.test(title)) {
    return false;
  }

  if (!matchesModel(title, p.model)) {
    return false;
  }

  if (p.storage) {
    const wanted = normalizeStorage(p.storage);

    const found = [
      ...title.matchAll(/(\d+)\s?(gb|tb)/gi),
    ].map((match) => normalizeStorage(match[0]));

    if (!wanted || !found.includes(wanted)) {
      return false;
    }
  }

  return true;
}
