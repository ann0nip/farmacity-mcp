/**
 * build_cart_link tool implementation
 * Creates VTEX cart deep link for manual checkout
 * VERIFIED: Regional seller links (sc=4) work correctly
 */

import { resolveLocationTool } from "./resolve-location.js";
import { getProductTool } from "./get-product.js";
import type { CartLink } from "../types.js";

export interface BuildCartLinkArgs {
  items: Array<{
    skuId: string;
    quantity: number;
    productName?: string;
  }>;
  postalCode: string; // Now required - regional seller is mandatory
}

export async function buildCartLinkTool(
  args: BuildCartLinkArgs
): Promise<CartLink> {
  const { items, postalCode } = args;

  if (!items || items.length === 0) {
    throw new Error("At least one item is required");
  }

  if (!postalCode || !/^\d{4}$/.test(postalCode)) {
    throw new Error(
      "postalCode is required and must be a 4-digit Argentine postal code (e.g., '5000' for Córdoba). " +
        "Cart links MUST use regional sellers. Generic seller=1 links do not work."
    );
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

  // Resolve regional seller (required)
  const location = await resolveLocationTool({ postalCode });

  if (!location.hasDeliverySellers || location.sellers.length === 0) {
    throw new Error(
      `No delivery sellers found for postal code ${postalCode}. ` +
        `This area may only support in-store pickup. Try a different postal code or use pickup mode.`
    );
  }

  const seller = location.sellers[0]; // Use first available seller
  const salesChannel = location.salesChannel;

  // Check each item for pickup-only or delivery restrictions
  for (const item of items) {
    try {
      const product = await getProductTool({
        productId: item.skuId,
        postalCode,
      });

      if (product.isPickupOnly) {
        warnings.push(
          `⚠️ "${product.productName}" is marked "Solo retiro en tienda" (pickup only). ` +
            `When you open this cart link, Farmacity will show "Los siguientes productos no están disponibles en la ubicación elegida" ` +
            `for delivery to CP ${postalCode}. You must select "Retiro en tienda" (pickup in-store) for this item.`
        );
      }

      if (!product.isDeliverable) {
        warnings.push(
          `⚠️ "${product.productName}" may not be deliverable to CP ${postalCode}.`
        );
      }
    } catch (error) {
      warnings.push(
        `Could not verify availability for SKU ${item.skuId}: ${(error as Error).message}`
      );
    }
  }

  // Build the cart URL using VTEX pattern with regional seller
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
    `✅ Cart link mechanism VERIFIED: Regional seller links (sc=4) successfully add products to cart. ` +
      `However, you must open this link in your own browser and complete checkout manually. ` +
      `The MCP server never performs checkout operations.`
  );

  return {
    url,
    items,
    seller,
    salesChannel,
    postalCode,
    warnings,
  };
}
