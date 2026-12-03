/**
 * resolve_location tool implementation
 */

import { resolveLocation as apiResolveLocation } from "../farmacity-api.js";
import type { RegionInfo } from "../types.js";

export interface ResolveLocationArgs {
  postalCode: string;
}

export interface LocationResult {
  postalCode: string;
  regionId?: string;
  sellers: string[];
  salesChannel: number;
  hasDeliverySellers: boolean;
  warnings: string[];
  geoCoordinates?: number[];
}

export async function resolveLocationTool(
  args: ResolveLocationArgs
): Promise<LocationResult> {
  const { postalCode } = args;

  if (!postalCode || !/^\d{4}$/.test(postalCode)) {
    throw new Error(
      "postalCode must be a 4-digit Argentine postal code (e.g., 5000 for Córdoba)"
    );
  }

  // Try sales channel 4 (branch sellers) first, as it's the most common for delivery
  const regionSC4 = await apiResolveLocation(postalCode, 4);

  const warnings: string[] = [];

  if (!regionSC4 || regionSC4.sellers.length === 0) {
    warnings.push(
      `No delivery sellers found for postal code ${postalCode}. ` +
        `You may still be able to pick up in-store. Some areas like 3500 (Resistencia) ` +
        `have branches but no home delivery through this API.`
    );

    return {
      postalCode,
      sellers: [],
      salesChannel: 4,
      hasDeliverySellers: false,
      warnings,
    };
  }

  return {
    postalCode,
    regionId: regionSC4.regionId,
    sellers: regionSC4.sellers,
    salesChannel: 4,
    hasDeliverySellers: true,
    warnings,
    geoCoordinates: regionSC4.geoCoordinates,
  };
}
