/**
 * list_coupons tool implementation
 * Parses coupons from /cuponera page
 */

import { fetchCouponsPage } from "../farmacity-api.js";
import type { Coupon } from "../types.js";

export interface ListCouponsArgs {
  includeExpired?: boolean;
}

function parseDate(dateStr: string): Date | null {
  // Try to parse dates in format DD/MM/YYYY
  const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) {
    const [, day, month, year] = match;
    // Set to end of day to properly check expiry
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    date.setHours(23, 59, 59, 999);
    return date;
  }
  return null;
}

function extractCouponsFromHTML(html: string): Coupon[] {
  const coupons: Coupon[] = [];

  // This is a simplified parser - in a real implementation, you'd use a proper HTML parser
  // For now, we'll look for common patterns in the couponera page

  // Look for coupon codes in uppercase (like BLACK10, BLACK20, etc.)
  const codePattern = /\b([A-Z]{3,}[0-9]{1,3})\b/g;
  const codes = Array.from(html.matchAll(codePattern)).map((m) => m[1]);

  // Look for validity dates
  const datePattern = /(\d{2}\/\d{2}\/\d{4})\s*[-–—]\s*(\d{2}\/\d{2}\/\d{4})/g;
  const dates = Array.from(html.matchAll(datePattern));

  // Create coupon objects from found codes
  const uniqueCodes = [...new Set(codes)];
  const now = new Date();

  for (let i = 0; i < uniqueCodes.length; i++) {
    const code = uniqueCodes[i];
    let validFrom: Date | null = null;
    let validUntil: Date | null = null;
    let isExpired = false;

    // Try to match with a date range
    if (dates[i]) {
      validFrom = parseDate(dates[i][1]);
      validUntil = parseDate(dates[i][2]);

      if (validUntil) {
        isExpired = validUntil < now;
      }
    }

    // Special case: BLACK10 and BLACK20 were for Black Friday 2026 (26/11-02/12/2026)
    // Research notes confirm they expired on Dec 2, 2026
    if ((code === "BLACK10" || code === "BLACK20") && !validUntil) {
      const blackFridayEnd = new Date(2026, 11, 2, 23, 59, 59); // Dec 2, 2026 end of day
      validFrom = new Date(2026, 10, 26); // Nov 26, 2026
      validUntil = blackFridayEnd;
      isExpired = now > blackFridayEnd;
    }

    coupons.push({
      code,
      title: `Cupón ${code}`,
      validFrom: validFrom?.toISOString(),
      validUntil: validUntil?.toISOString(),
      isExpired,
      requiresLogin: true, // Farmacity requires login to use coupons
    });
  }

  return coupons;
}

export async function listCouponsTool(
  args: ListCouponsArgs
): Promise<{ coupons: Coupon[]; disclaimer: string }> {
  const { includeExpired = false } = args;

  const html = await fetchCouponsPage();
  let coupons = extractCouponsFromHTML(html);

  if (!includeExpired) {
    coupons = coupons.filter((c) => !c.isExpired);
  }

  return {
    coupons,
    disclaimer:
      "Coupons require logging into Tu Farmacity account and entering the code at checkout. " +
      "Some coupons may have already expired or have minimum purchase requirements. " +
      "Always check the official cuponera page for current terms.",
  };
}
