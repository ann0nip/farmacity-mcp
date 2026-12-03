/**
 * get_product tool implementation
 */

import { searchProducts } from "../farmacity-api.js";
import type { ProductCard } from "../types.js";
import { vtexProductToCard } from "./search-products.js";

export interface GetProductArgs {
  productId?: string;
  ean?: string;
  postalCode?: string;
}

export async function getProductTool(
  args: GetProductArgs
): Promise<ProductCard> {
  const { productId, ean, postalCode } = args;

  if (!productId && !ean) {
    throw new Error("Either productId or ean parameter is required");
  }

  const results = await searchProducts({
    productId,
    ean,
    from: 0,
    to: 0, // Just get one result
  });

  if (results.length === 0) {
    throw new Error(
      `Product not found with ${productId ? `productId: ${productId}` : `EAN: ${ean}`}`
    );
  }

  // Convert the product to ProductCard format
  const card = vtexProductToCard(results[0]);

  if (!card) {
    throw new Error("Failed to convert product data - no valid seller/item found");
  }

  return card;
}
