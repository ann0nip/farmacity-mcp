/**
 * Tests for parsers and calculations with recorded fixtures
 * These tests do not require network access
 */

import { describe, it, expect } from "vitest";
import type { VtexProduct, BankPromo } from "../src/types.js";
import productSearchFixture from "./fixtures/product-search.json";
import bankPromosFixture from "./fixtures/bank-promos.json";

describe("Product parsing", () => {
  it("should parse Ibuprofeno with 2x1 cluster and 'Solo retiro' highlight", () => {
    const product = productSearchFixture[0] as VtexProduct;

    expect(product.productId).toBe("240916");
    expect(product.productName).toBe("Ibuprofeno 400 x 20 Comp");
    expect(product.productClusters?.["4950"]).toBe("2X1");
    expect(product.clusterHighlights?.["4948"]).toBe("Solo retiro en tienda");

    const item = product.items[0];
    const offer = item.sellers[0].commertialOffer;

    expect(offer.Price).toBe(6600);
    expect(offer.ListPrice).toBe(6600);
    expect(offer.IsAvailable).toBe(true);
    expect(offer.AvailableQuantity).toBe(99999); // Placeholder
  });

  it("should parse Protector Solar with web discount", () => {
    const product = productSearchFixture[1] as VtexProduct;

    expect(product.productId).toBe("123456");
    expect(product.productName).toBe("Protector Solar FPS 50+ x 200ml");

    const offer = product.items[0].sellers[0].commertialOffer;

    expect(offer.Price).toBe(45000);
    expect(offer.ListPrice).toBe(50000);
    expect(offer.DiscountHighLight[0]).toContain("Solo Web");

    const discount = ((offer.ListPrice - offer.Price) / offer.ListPrice) * 100;
    expect(discount).toBe(10);
  });

  it("should handle installments correctly", () => {
    const product = productSearchFixture[0] as VtexProduct;
    const installments = product.items[0].sellers[0].commertialOffer.Installments;

    expect(installments).toBeDefined();
    expect(installments.length).toBeGreaterThan(0);

    const maxInstallment = installments.reduce((max, current) =>
      current.NumberOfInstallments > max.NumberOfInstallments ? current : max
    );

    expect(maxInstallment.NumberOfInstallments).toBe(6);
    expect(maxInstallment.PaymentSystemName).toBe("Visa");
  });
});

describe("Bank promos parsing", () => {
  it("should parse Galicia jueves MODO promo", () => {
    const promo = bankPromosFixture[0] as any;

    expect(promo.Banco).toBe("Galicia");
    expect(promo.Promoción).toContain("Jueves");
    expect(promo.Promoción).toContain("25%");
    expect(promo.Tienda).toBe("ONLINE");
    expect(promo.Legales).toContain("Tope $15.000");
  });

  it("should parse Mercado Pago miércoles promo", () => {
    const promo = bankPromosFixture[1] as any;

    expect(promo.Banco).toBe("Mercado Pago");
    expect(promo.Promoción).toContain("Miércoles");
    expect(promo.Promoción).toContain("20%");
    expect(promo.Legales).toContain("Mínimo $50.000");
  });

  it("should handle promos without text in Promoción field", () => {
    const promo = bankPromosFixture[2] as any;

    expect(promo.Promoción).toBe("");
    expect(promo.Cuotas).toBe("6");
    expect(promo.TNA).toBe("45.0");
  });

  it("should extract percentage from promo text", () => {
    const juevesPromo = bankPromosFixture[0] as any;
    const percentMatch = juevesPromo.Promoción.match(/(\d+)%/);

    expect(percentMatch).toBeTruthy();
    expect(percentMatch![1]).toBe("25");
  });
});

describe("Price per unit calculation", () => {
  it("should extract amount and unit from Ibuprofeno name", () => {
    const productName = "Ibuprofeno 400 x 20 Comp";

    // For this product, extract the count (20 comprimidos)
    const pattern = /x\s*(\d+)\s*(comp|comprimidos)/i;
    const match = productName.match(pattern);

    expect(match).toBeTruthy();
    expect(match![1]).toBe("20");
    expect(match![2].toLowerCase()).toBe("comp");
    
    // Note: The "400" represents 400mg dosage per pill but isn't explicitly marked with "mg" in the name
    // so it won't be matched by a strict unit pattern
  });

  it("should extract amount and unit from Protector Solar name", () => {
    const productName = "Protector Solar FPS 50+ x 200ml";

    const pattern = /(\d+(?:\.\d+)?)\s*(mg|g|kg|ml|l|comp|comprimidos)/i;
    const match = productName.match(pattern);

    expect(match).toBeTruthy();
    expect(match![1]).toBe("200");
    expect(match![2].toLowerCase()).toBe("ml");
  });

  it("should calculate price per unit correctly", () => {
    const price = 45000;
    const amount = 200; // ml

    const pricePerUnit = price / amount;

    expect(pricePerUnit).toBe(225); // ARS 225 per ml
  });
});

describe("Best value comparison logic", () => {
  it("should identify applicable 2x1 promotion", () => {
    const product = productSearchFixture[0] as VtexProduct;
    const has2x1 = product.productClusters && Object.values(product.productClusters).some(
      (cluster) => cluster.includes("2X1")
    );

    expect(has2x1).toBe(true);
  });

  it("should calculate potential bank discount", () => {
    const price = 45000;
    const promoPercent = 25; // Galicia jueves

    const discount = (price * promoPercent) / 100;

    expect(discount).toBe(11250);

    const finalPrice = price - discount;
    expect(finalPrice).toBe(33750);
  });

  it("should handle multiple applicable promos", () => {
    const price = 45000;
    const listPrice = 50000;

    const webDiscount = listPrice - price; // 5000
    const bankPercent = 20; // Mercado Pago miércoles
    const bankDiscount = (price * bankPercent) / 100; // 9000

    // Web discount already applied
    expect(webDiscount).toBe(5000);

    // Bank promo applies to current price (after web discount)
    expect(bankDiscount).toBe(9000);

    // Total savings: web discount + bank reimbursement
    const totalSavings = webDiscount + bankDiscount;
    expect(totalSavings).toBe(14000);

    const finalEstimate = listPrice - totalSavings;
    expect(finalEstimate).toBe(36000);
  });
});

describe("Cart link generation", () => {
  it("should build correct VTEX cart URL with single item", () => {
    const skuId = "240916";
    const quantity = 2;
    const seller = "1";
    const sc = 1;

    const baseUrl = "https://www.farmacity.com/checkout/cart/add";
    const params = new URLSearchParams();
    params.append("sc", sc.toString());
    params.append("sku", skuId);
    params.append("qty", quantity.toString());
    params.append("seller", seller);

    const url = `${baseUrl}?${params.toString()}`;

    expect(url).toContain("/checkout/cart/add");
    expect(url).toContain("sku=240916");
    expect(url).toContain("qty=2");
    expect(url).toContain("seller=1");
    expect(url).toContain("sc=1");
  });

  it("should build cart URL with multiple items", () => {
    const items = [
      { skuId: "240916", quantity: 2 },
      { skuId: "123456", quantity: 1 },
    ];
    const seller = "farmacityarsuc318";
    const sc = 4;

    const baseUrl = "https://www.farmacity.com/checkout/cart/add";
    const params = new URLSearchParams();
    params.append("sc", sc.toString());

    items.forEach((item) => {
      params.append("sku", item.skuId);
      params.append("qty", item.quantity.toString());
      params.append("seller", seller);
    });

    const url = `${baseUrl}?${params.toString()}`;

    expect(url).toContain("sku=240916");
    expect(url).toContain("sku=123456");
    expect(url).toContain("seller=farmacityarsuc318");
    expect(url).toContain("sc=4");
  });
});

describe("Regional seller logic", () => {
  it("should use sales channel 4 for branch sellers", () => {
    const whitelabel = "farmacityarsuc318";

    // According to research: if whitelabel !== "farmacityar", use sc=4
    const sc = whitelabel === "farmacityar" ? 1 : 4;

    expect(sc).toBe(4);
  });

  it("should use sales channel 1 for main seller", () => {
    const whitelabel = "farmacityar";

    const sc = whitelabel === "farmacityar" ? 1 : 4;

    expect(sc).toBe(1);
  });

  it("should recognize postal code format", () => {
    const validCodes = ["5000", "1425", "3500"];
    const invalidCodes = ["500", "50000", "abcd", "5000a"];

    const pattern = /^\d{4}$/;

    validCodes.forEach((code) => {
      expect(pattern.test(code)).toBe(true);
    });

    invalidCodes.forEach((code) => {
      expect(pattern.test(code)).toBe(false);
    });
  });
});
