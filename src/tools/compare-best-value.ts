/**
 * compare_best_value tool implementation
 * Calculates price per unit and identifies applicable promotions
 */

import { getProductTool } from "./get-product.js";
import { listBankPromosTool } from "./list-bank-promos.js";
import type { BestValueComparison } from "../types.js";

export interface CompareBestValueArgs {
  productId?: string;
  ean?: string;
  postalCode?: string;
  dayOfWeek?: string;
  bank?: string;
  preferDeliverable?: boolean;
}

function extractUnit(productName: string): {
  amount: number | null;
  unit: string | null;
} {
  // Try to extract quantities like "400mg", "20 comp", "100ml", etc.
  const patterns = [
    /(\d+(?:\.\d+)?)\s*(mg|g|kg|ml|l|comp|comprimidos|cápsulas|capsulas|tabletas|sobres)/i,
    /x\s*(\d+)\s*(mg|g|kg|ml|l|comp|comprimidos|cápsulas|capsulas|tabletas|sobres)/i,
  ];

  for (const pattern of patterns) {
    const match = productName.match(pattern);
    if (match) {
      return {
        amount: parseFloat(match[1]),
        unit: match[2].toLowerCase(),
      };
    }
  }

  return { amount: null, unit: null };
}

export async function compareBestValueTool(
  args: CompareBestValueArgs
): Promise<BestValueComparison> {
  const { productId, ean, postalCode, dayOfWeek, bank } = args;

  if (!productId && !ean) {
    throw new Error("Either productId or ean is required");
  }

  // Get product details
  const product = await getProductTool({ productId, ean, postalCode });

  // Extract unit information
  const { amount, unit } = extractUnit(product.productName);

  let pricePerUnit: number | undefined;
  if (amount && unit) {
    pricePerUnit = product.price / amount;
  }

  // Get applicable bank promos
  const bankPromos = await listBankPromosTool({ dayOfWeek, bank });

  const applicablePromos: Array<{
    type: "bank" | "web" | "cluster";
    description: string;
    potentialDiscount?: number;
  }> = [];

  // Check web discounts
  if (product.discount) {
    applicablePromos.push({
      type: "web",
      description: `${product.discount}% web discount already applied`,
      potentialDiscount: product.listPrice - product.price,
    });
  }

  if (product.discountHighlight) {
    applicablePromos.push({
      type: "web",
      description: product.discountHighlight,
    });
  }

  // Check cluster promos (2x1, etc.)
  product.promoTags.forEach((tag) => {
    if (tag === "2x1") {
      applicablePromos.push({
        type: "cluster",
        description: "2x1 promotion - buy 2, pay for 1",
        potentialDiscount: product.price, // Saves one unit's price
      });
    } else {
      applicablePromos.push({
        type: "cluster",
        description: tag,
      });
    }
  });

  // Add relevant bank promos
  bankPromos.promos.forEach((promo) => {
    // Try to extract percentage from promotion text
    const percentMatch = promo.promotion?.match(/(\d+)%/);
    let discount: number | undefined;

    if (percentMatch) {
      const percent = parseInt(percentMatch[1]);
      discount = (product.price * percent) / 100;
    }

    applicablePromos.push({
      type: "bank",
      description: `${promo.bank} - ${promo.promotion || promo.name}`,
      potentialDiscount: discount,
    });
  });

  const notes: string[] = [];

  // Delivery vs pickup availability
  if (product.isPickupOnly) {
    notes.push(
      "⚠️ This product is PICKUP-ONLY ('Solo retiro en tienda'). It cannot be delivered. " +
        "If you need delivery, search for an alternative product."
    );
  } else if (product.isDeliverable) {
    notes.push("✅ This product is deliverable (not pickup-only).");
  }

  if (product.availabilityNotes.length > 0) {
    notes.push(...product.availabilityNotes);
  }

  if (amount && unit) {
    notes.push(
      `Product contains ${amount}${unit}. Price per ${unit}: ARS ${pricePerUnit?.toFixed(2)}`
    );
  } else {
    notes.push("Could not extract unit information for price-per-unit calculation");
  }

  if (applicablePromos.some((p) => p.type === "bank")) {
    notes.push(
      "Bank promotions are typically reimbursements, not shelf discounts. Final price shown here does not include bank reimbursements."
    );
  }

  if (applicablePromos.some((p) => p.type === "cluster" && p.description.includes("2x1"))) {
    notes.push(
      "2x1 promotions may require buying 2 units. The displayed price is per unit; total savings apply when purchasing the required quantity."
    );
  }

  // Calculate estimate if we have discounts
  let finalPriceEstimate: number | undefined;
  const totalBankDiscount = applicablePromos
    .filter((p) => p.type === "bank" && p.potentialDiscount)
    .reduce((sum, p) => sum + (p.potentialDiscount || 0), 0);

  if (totalBankDiscount > 0) {
    finalPriceEstimate = Math.max(0, product.price - totalBankDiscount);
    notes.push(
      `Estimated final price includes largest applicable bank promo reimbursement. Actual reimbursement timing and limits vary by bank.`
    );
  }

  return {
    productId: product.productId,
    productName: product.productName,
    price: product.price,
    listPrice: product.listPrice,
    pricePerUnit,
    unit: unit || undefined,
    applicablePromos,
    finalPriceEstimate,
    notes,
  };
}
