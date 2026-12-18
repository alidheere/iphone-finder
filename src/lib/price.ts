import type { CountryCode } from "./types";

/** Parses a price string exactly as shown. Returns null when the currency is unknown (we never guess silently). */
export function parsePrice(text: string, country: CountryCode) {
  const s = text.replace(/\u00a0/g, " ").trim();
  if (!s) return null;
  if (/\b(A|C|HK|NT|NZ|S|R)\$|MX\$/.test(s)) return null; // other dollar currencies: unsupported
  let currency: string | null = null;
  let assumed = false;
  if (/CN¥|CNY|RMB|人民币/i.test(s)) currency = "CNY";
  else if (/[¥￥]/.test(s)) { currency = country === "cn" ? "CNY" : "JPY"; assumed = true; }
  else if (/£|GBP/i.test(s) && !/SS£/.test(s)) currency = "GBP";
  else if (/SSP|SS£/i.test(s)) currency = "SSP";
  else if (/€|EUR/i.test(s)) currency = "EUR";
  else if (/AED|د\.إ|\bDhs?\b/i.test(s)) currency = "AED";
  else if (/US\$|USD/i.test(s)) currency = "USD";
  else if (/\$/.test(s)) { currency = "USD"; assumed = country !== "us"; }
  if (!currency) return null;
  const m = s.match(/\d[\d.,\s]*/);
  if (!m) return null;
  let n = m[0].replace(/\s/g, "").replace(/[.,]$/, "");
  const lastDot = n.lastIndexOf("."), lastComma = n.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    n = lastDot > lastComma ? n.replace(/,/g, "") : n.replace(/\./g, "").replace(",", ".");
  } else if (lastComma >= 0) {
    n = /,\d{2}$/.test(n) ? n.replace(",", ".") : n.replace(/,/g, "");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, "");
  const amount = parseFloat(n);
  if (!isFinite(amount) || amount <= 0) return null;
  return { amount, currency, assumed };
}

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${currency}`;
  }
}
