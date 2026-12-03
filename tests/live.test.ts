/**
 * Live network tests (optional - marked as skip by default)
 * Run with: npm test -- --run tests/live.test.ts
 *
 * These tests make actual HTTP requests to Farmacity's APIs
 * and should only be run occasionally to verify endpoints are still working.
 */

import { describe, it, expect } from "vitest";
import { searchProducts, resolveLocation, fetchBankPromosPage, fetchCouponsPage } from "../src/farmacity-api.js";

describe.skip("Live API tests", () => {
  it("should search for ibuprofeno", async () => {
    const results = await searchProducts({
      query: "ibuprofeno",
      from: 0,
      to: 2,
    });

    expect(results).toBeDefined();
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThan(0);

    const firstProduct = results[0];
    expect(firstProduct.productId).toBeDefined();
    expect(firstProduct.productName).toBeDefined();
    expect(firstProduct.items).toBeDefined();
    expect(firstProduct.items.length).toBeGreaterThan(0);
  }, 15000);

  it("should resolve location for Córdoba (5000)", async () => {
    const region = await resolveLocation("5000", 4);

    expect(region).toBeDefined();
    expect(region?.regionId).toBeDefined();
    expect(region?.sellers).toBeDefined();
    expect(Array.isArray(region?.sellers)).toBe(true);

    if (region && region.sellers.length > 0) {
      expect(region.sellers[0]).toContain("farmacityarsuc");
    }
  }, 15000);

  it("should handle Resistencia (3500) with no sellers", async () => {
    const region = await resolveLocation("3500", 4);

    expect(region).toBeDefined();
    
    // According to research, 3500 returns empty sellers array
    if (region) {
      expect(region.sellers).toBeDefined();
      // May be empty for areas without delivery
    }
  }, 15000);

  it("should fetch bank promos page", async () => {
    const html = await fetchBankPromosPage();

    expect(html).toBeDefined();
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
    expect(html).toContain("jsonData");
  }, 15000);

  it("should fetch coupons page", async () => {
    const html = await fetchCouponsPage();

    expect(html).toBeDefined();
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
  }, 15000);

  it("should lookup product by productId", async () => {
    // Using the Ibuprofeno productId from research
    const results = await searchProducts({
      productId: "240916",
      from: 0,
      to: 0,
    });

    expect(results).toBeDefined();
    expect(results.length).toBe(1);

    const product = results[0];
    expect(product.productId).toBe("240916");
    expect(product.productName).toContain("Ibuprofeno");
  }, 15000);
});
