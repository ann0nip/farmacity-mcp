/**
 * get_product tool implementation
 */

import { searchProducts } from "../farmacity-api.js";
import type { ProductCard } from "../types.js";
import { searchProductsTool } from "./search-products.js";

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

  // Reuse the search tool's conversion logic
  const searchResult = await searchProductsTool({
    query: results[0].productName,
    limit: 1,
    postalCode,
  });

  if (searchResult.products.length === 0) {
    throw new Error("Failed to convert product data");
  }

  return searchResult.products[0];
}
