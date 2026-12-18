
const BASE = "https://google.serper.dev";

async function call(
  path: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const key = process.env.SERPER_API_KEY;

  if (!key) {
    throw new Error("SERPER_API_KEY is not set");
  }

  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "X-API-KEY": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    throw new Error(`Serper ${path} returned ${res.status}`);
  }

  return res.json() as Promise<Record<string, unknown>>;
}

/* ---------------- Image Helpers ---------------- */

function getImageUrl(item: Record<string, unknown>): string | undefined {
  const candidates = [
    item.imageUrl,
    item.image,
    item.thumbnailUrl,
    item.thumbnail,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;

    try {
      const url = new URL(candidate);

      if (url.protocol === "https:" || url.protocol === "http:") {
        return url.toString();
      }
    } catch {
      continue;
    }
  }

  return undefined;
}

/* ---------------- Response Types ---------------- */

export interface ShoppingItem {
  title: string;
  source?: string;
  link: string;
  price?: string;
  imageUrl?: string;
  position?: number;
}

export interface OrganicItem {
  title: string;
  link: string;
  snippet?: string;
  date?: string;
  position?: number;
}

/* ---------------- Shopping Search ---------------- */

export async function serperShopping(
  q: string,
  gl: string,
  hl: string,
): Promise<ShoppingItem[]> {
  const data = await call("/shopping", {
    q,
    gl,
    hl,
    num: 40,
  });

  const shopping = Array.isArray(data.shopping)
    ? data.shopping
    : [];


  return shopping.flatMap((value, index) => {
    if (
      typeof value !== "object" ||
      value === null
    ) {
      return [];
    }

    const item = value as Record<string, unknown>;

    if (
      typeof item.title !== "string" ||
      typeof item.link !== "string"
    ) {
      return [];
    }

    return [{
      title: item.title,
      link: item.link,
      source:
        typeof item.source === "string"
          ? item.source
          : undefined,
      price:
        typeof item.price === "string"
          ? item.price
          : undefined,
      imageUrl: getImageUrl(item),
      position:
        typeof item.position === "number"
          ? item.position
          : index + 1,
    }];
  });
}

/* ---------------- Organic Search ---------------- */

export async function serperSearch(
  q: string,
  gl: string,
  hl: string,
): Promise<OrganicItem[]> {
  const data = await call("/search", {
    q,
    gl,
    hl,
    num: 20,
  });

  const organic = Array.isArray(data.organic)
    ? data.organic
    : [];

  return organic.flatMap((value, index) => {
    if (
      typeof value !== "object" ||
      value === null
    ) {
      return [];
    }

    const item = value as Record<string, unknown>;

    if (
      typeof item.title !== "string" ||
      typeof item.link !== "string"
    ) {
      return [];
    }

    return [{
      title: item.title,
      link: item.link,
      snippet:
        typeof item.snippet === "string"
          ? item.snippet
          : undefined,
      date:
        typeof item.date === "string"
          ? item.date
          : undefined,
      position:
        typeof item.position === "number"
          ? item.position
          : index + 1,
    }];
  });
}
