/**
 * search_products tool implementation
 */

import { searchProducts } from "../farmacity-api.js";
import type { ProductCard, VtexProduct } from "../types.js";

export interface SearchProductsArgs {
  query: string;
  postalCode?: string;
  limit?: number;
  offset?: number;
  excludePickupOnly?: boolean;
}

export function vtexProductToCard(product: VtexProduct): ProductCard | null {
  if (!product.items || product.items.length === 0) {
    return null;
  }

  const item = product.items[0];
  const seller = item.sellers?.[0];

  if (!seller) {
    return null;
  }

  const offer = seller.commertialOffer;
  const discount =
    offer.ListPrice > offer.Price
      ? Math.round(((offer.ListPrice - offer.Price) / offer.ListPrice) * 100)
      : undefined;

  const promoTags: string[] = [];

  // Extract promo clusters
  if (product.productClusters) {
    Object.values(product.productClusters).forEach((cluster) => {
      if (cluster.toLowerCase().includes("2x1")) {
        promoTags.push("2x1");
      }
      if (cluster.toLowerCase().includes("black friday")) {
        promoTags.push("Black Friday");
      }
    });
  }

  // Extract discount highlights
  if (offer.DiscountHighLight && offer.DiscountHighLight.length > 0) {
    offer.DiscountHighLight.forEach((highlight) => {
      if (highlight.includes("Solo Web")) {
        promoTags.push("Solo Web");
      }
    });
  }

  const availabilityNotes: string[] = [];
  let isPickupOnly = false;
  let isDeliverable = true;

  // Check cluster highlights for special availability
  if (product.clusterHighlights) {
    Object.values(product.clusterHighlights).forEach((highlight) => {
      if (highlight.toLowerCase().includes("solo retiro")) {
        availabilityNotes.push("Solo retiro en tienda");
        isPickupOnly = true;
        isDeliverable = false;
      }
      if (highlight.toLowerCase().includes("requiere receta")) {
        availabilityNotes.push("Requiere receta");
      }
    });
  }

  // Handle quantity 99999 as placeholder
  if (!offer.IsAvailable) {
    availabilityNotes.push("No disponible");
    isDeliverable = false;
  } else if (offer.AvailableQuantity === 99999 || offer.AvailableQuantity === 100) {
    availabilityNotes.push("Stock sujeto a verificación");
  }

  // Find best installment option
  let installments;
  if (offer.Installments && offer.Installments.length > 0) {
    const bestInstallment = offer.Installments.reduce((best, current) =>
      current.NumberOfInstallments > best.NumberOfInstallments ? current : best
    );
    installments = {
      maxInstallments: bestInstallment.NumberOfInstallments,
      paymentSystem: bestInstallment.PaymentSystemName,
      installmentValue: bestInstallment.Value,
    };
  }

  return {
    productId: product.productId,
    productName: product.productName,
    brand: product.brand,
    url: `${product.link.startsWith("http") ? "" : "https://www.farmacity.com"}${product.link}`,
    skuId: item.itemId,
    ean: item.ean,
    imageUrl: item.images[0]?.imageUrl || "",
    price: offer.Price,
    listPrice: offer.ListPrice,
    currency: "ARS",
    discount,
    discountHighlight: offer.DiscountHighLight?.[0],
    promoTags,
    isAvailable: offer.IsAvailable,
    isPickupOnly,
    isDeliverable,
    availabilityNotes,
    installments,
  };
}

export async function searchProductsTool(
  args: SearchProductsArgs
): Promise<{ products: ProductCard[]; totalFound: number; query: string; postalCode?: string; filtered?: number }> {
  const { query, limit = 20, offset = 0, postalCode, excludePickupOnly = false } = args;

  if (!query || query.trim().length === 0) {
    throw new Error("Query parameter is required and cannot be empty");
  }

  // VTEX uses inclusive _to, so for limit 20 starting at 0, _to should be 19
  const to = offset + limit - 1;

  const results = await searchProducts({
    query: query.trim(),
    from: offset,
    to,
  });

  let cards = results
    .map((product) => vtexProductToCard(product))
    .filter((card): card is ProductCard => card !== null);

  const totalBeforeFilter = cards.length;

  // Filter pickup-only if requested
  if (excludePickupOnly) {
    cards = cards.filter((card) => card.isDeliverable && !card.isPickupOnly);
  }

  return {
    products: cards,
    totalFound: cards.length,
    query: query.trim(),
    postalCode,
    ...(excludePickupOnly && { filtered: totalBeforeFilter - cards.length }),
  };
}
