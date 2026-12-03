/**
 * Common types for Farmacity MCP server
 */

export interface VtexProduct {
  productId: string;
  productName: string;
  brand: string;
  link: string;
  items: VtexItem[];
  productClusters?: Record<string, string>;
  searchableClusters?: Record<string, string>;
  clusterHighlights?: Record<string, string>;
  categories: string[];
  categoriesIds: string[];
}

export interface VtexItem {
  itemId: string;
  name: string;
  ean: string;
  images: Array<{
    imageUrl: string;
    imageTag: string;
  }>;
  sellers: VtexSeller[];
}

export interface VtexSeller {
  sellerId: string;
  sellerName: string;
  commertialOffer: {
    Price: number;
    ListPrice: number;
    PriceWithoutDiscount: number;
    FullSellingPrice: number;
    IsAvailable: boolean;
    AvailableQuantity: number;
    Installments: Array<{
      Value: number;
      InterestRate: number;
      NumberOfInstallments: number;
      PaymentSystemName: string;
    }>;
    DiscountHighLight: string[];
  };
}

export interface ProductSearchParams {
  query?: string;
  postalCode?: string;
  from?: number;
  to?: number;
  sellerId?: string;
  productId?: string;
  ean?: string;
}

export interface ProductCard {
  productId: string;
  productName: string;
  brand: string;
  url: string;
  skuId: string;
  ean: string;
  imageUrl: string;
  price: number;
  listPrice: number;
  currency: "ARS";
  discount?: number;
  discountHighlight?: string;
  promoTags: string[];
  isAvailable: boolean;
  isPickupOnly: boolean;
  isDeliverable: boolean;
  availabilityNotes: string[];
  installments?: {
    maxInstallments: number;
    paymentSystem: string;
    installmentValue: number;
  };
}

export interface RegionInfo {
  regionId: string;
  sellers: string[];
  geoCoordinates: number[];
}

export interface BankPromo {
  bank: string;
  card: string;
  name: string;
  promotion?: string;
  legal?: string;
  installments?: string;
  interest?: string;
  channel?: "ONLINE" | "SUCURSAL" | "BOTH";
  daysOfWeek?: string[];
}

export interface Coupon {
  code?: string;
  title: string;
  description?: string;
  validFrom?: string;
  validUntil?: string;
  isExpired: boolean;
  requiresLogin: boolean;
}

export interface CartLink {
  url: string;
  items: Array<{
    skuId: string;
    quantity: number;
    productName?: string;
  }>;
  seller: string;
  salesChannel: number;
  postalCode?: string;
  warnings: string[];
}

export interface BestValueComparison {
  productId: string;
  productName: string;
  price: number;
  listPrice: number;
  pricePerUnit?: number;
  unit?: string;
  applicablePromos: Array<{
    type: "bank" | "web" | "cluster";
    description: string;
    potentialDiscount?: number;
  }>;
  finalPriceEstimate?: number;
  notes: string[];
}
