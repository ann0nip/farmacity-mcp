/**
 * build_cart_link tool implementation
 * Creates VTEX cart deep link for manual checkout
 */

import { resolveLocationTool } from "./resolve-location.js";
import type { CartLink } from "../types.js";

export interface BuildCartLinkArgs {
  items: Array<{
    skuId: string;
    quantity: number;
    productName?: string;
  }>;
  postalCode?: string;
}

export async function buildCartLinkTool(
  args: BuildCartLinkArgs
): Promise<CartLink> {
  const { items, postalCode } = args;

  if (!items || items.length === 0) {
    throw new Error("At least one item is required");
  }

  // Validate items
  for (const item of items) {
    if (!item.skuId || item.skuId.trim().length === 0) {
      throw new Error("All items must have a valid skuId");
    }
    if (!item.quantity || item.quantity < 1) {
      throw new Error("All items must have quantity >= 1");
    }
  }

  const warnings: string[] = [];
  let seller = "1"; // Default seller (main Farmacity SA)
  let salesChannel = 1; // Default sales channel

  // If postal code provided, try to resolve regional seller
  if (postalCode) {
    try {
      const location = await resolveLocationTool({ postalCode });

      if (location.hasDeliverySellers && location.sellers.length > 0) {
        seller = location.sellers[0]; // Use first available seller
        salesChannel = location.salesChannel;
      } else {
        warnings.push(
          `No delivery sellers found for postal code ${postalCode}. ` +
            `Using default seller. You may need to select pickup in-store.`
        );
        warnings.push(...location.warnings);
      }
    } catch (error) {
      warnings.push(
        `Could not resolve location for postal code ${postalCode}: ${(error as Error).message}. ` +
          `Using default seller.`
      );
    }
  } else {
    warnings.push(
      "No postal code provided. Using default seller (Farmacity SA, sc=1). " +
        "The cart may need regionalization when you open it. " +
        "Consider providing postalCode for better seller selection."
    );
  }

  // Build the cart URL using VTEX pattern
  const baseUrl = "https://www.farmacity.com/checkout/cart/add";
  const params = new URLSearchParams();

  params.append("sc", salesChannel.toString());

  // Add each item
  items.forEach((item) => {
    params.append("sku", item.skuId);
    params.append("qty", item.quantity.toString());
    params.append("seller", seller);
  });

  const url = `${baseUrl}?${params.toString()}`;

  warnings.push(
    "⚠️ IMPORTANT: This cart link has NOT been verified in a live browser test. " +
      "The user must open this link in their own browser and complete checkout manually. " +
      "The MCP server never performs checkout operations."
  );

  if (!postalCode) {
    warnings.push(
      "⚠️ The site will likely ask you to select delivery method and location when you open this link."
    );
  }

  return {
    url,
    items,
    seller,
    salesChannel,
    postalCode,
    warnings,
  };
}
