/**
 * Farmacity VTEX API client
 * Public endpoints only, no authentication required
 */

import type {
  VtexProduct,
  ProductSearchParams,
  RegionInfo,
} from "./types.js";

const BASE_URL = "https://www.farmacity.com";
const USER_AGENT = "farmacity-mcp/0.1.0 (unofficial MCP server; github.com/your-repo)";

// Cache durations in seconds
const CACHE_CATALOG = 300; // 5 minutes
const CACHE_REGIONS = 600; // 10 minutes

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (entry && entry.expiresAt > Date.now()) {
    return entry.data;
  }
  cache.delete(key);
  return null;
}

function setCache<T>(key: string, data: T, ttlSeconds: number): void {
  cache.set(key, {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        ...options.headers,
      },
    });
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Search products using VTEX Legacy Catalog Search
 * This is the verified, working endpoint
 */
export async function searchProducts(
  params: ProductSearchParams
): Promise<VtexProduct[]> {
  const { query, from = 0, to = 49, sellerId, productId, ean } = params;

  let url = `${BASE_URL}/api/catalog_system/pub/products/search?`;
  const searchParams = new URLSearchParams();

  if (query) {
    searchParams.append("ft", query);
  }
  if (sellerId) {
    searchParams.append("fq", `sellerId:${sellerId}`);
  }
  if (productId) {
    searchParams.append("fq", `productId:${productId}`);
  }
  if (ean) {
    searchParams.append("fq", `ean:${ean}`);
  }

  searchParams.append("_from", from.toString());
  searchParams.append("_to", to.toString());

  url += searchParams.toString();

  const cacheKey = `search:${url}`;
  const cached = getCached<VtexProduct[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(
      `Farmacity API error: ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as VtexProduct[];
  setCache(cacheKey, data, CACHE_CATALOG);

  return data;
}

/**
 * Resolve location by postal code to get region info and available sellers
 */
export async function resolveLocation(
  postalCode: string,
  salesChannel: number = 4
): Promise<RegionInfo | null> {
  const url = `${BASE_URL}/api/checkout/pub/regions?country=ARG&postalCode=${postalCode}&sc=${salesChannel}`;

  const cacheKey = `region:${postalCode}:${salesChannel}`;
  const cached = getCached<RegionInfo>(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    if (response.status === 404) {
      return null;
    }
    throw new Error(
      `Region API error: ${response.status} ${response.statusText}`
    );
  }

  // API returns an array of regions
  const rawData = (await response.json()) as Array<{
    id: string;
    sellers: Array<{
      id: string;
      name: string;
      logo: string;
    }>;
    geoCoordinates?: number[];
  }>;

  if (!rawData || rawData.length === 0) {
    return null;
  }

  // Take the first region (there's usually only one per postal code + sc)
  const region = rawData[0];

  const data: RegionInfo = {
    regionId: region.id,
    sellers: region.sellers.map((s) => s.id),
    geoCoordinates: region.geoCoordinates || [],
  };

  setCache(cacheKey, data, CACHE_REGIONS);

  return data;
}

/**
 * Fetch bank promotions page and parse structured data
 */
export async function fetchBankPromosPage(): Promise<string> {
  const url = `${BASE_URL}/farmacity/medios-de-pago`;

  const cacheKey = "bank-promos-page";
  const cached = getCached<string>(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(
      `Bank promos page error: ${response.status} ${response.statusText}`
    );
  }

  const html = await response.text();
  setCache(cacheKey, html, CACHE_REGIONS); // Cache for 10 minutes

  return html;
}

/**
 * Fetch coupons page
 */
export async function fetchCouponsPage(): Promise<string> {
  const url = `${BASE_URL}/cuponera`;

  const cacheKey = "coupons-page";
  const cached = getCached<string>(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(
      `Coupons page error: ${response.status} ${response.statusText}`
    );
  }

  const html = await response.text();
  setCache(cacheKey, html, CACHE_CATALOG);

  return html;
}

/**
 * Get branches list from Master Data
 */
export async function fetchBranches(): Promise<
  Array<{
    id: string;
    name: string;
    whitelabel: string;
    type: string;
    active: boolean;
  }>
> {
  const url = `${BASE_URL}/api/dataentities/SW/search?_where=active=True&an=farmacityar`;

  const cacheKey = "branches";
  const cached = getCached<
    Array<{
      id: string;
      name: string;
      whitelabel: string;
      type: string;
      active: boolean;
    }>
  >(cacheKey);
  if (cached) {
    return cached;
  }

  const response = await fetchWithTimeout(url);

  if (!response.ok) {
    throw new Error(
      `Branches API error: ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as Array<{
    id: string;
    name: string;
    whitelabel: string;
    type: string;
    active: boolean;
  }>;
  setCache(cacheKey, data, CACHE_REGIONS);

  return data;
}
