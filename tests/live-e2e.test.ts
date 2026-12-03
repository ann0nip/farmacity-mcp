/**
 * End-to-end live tests through the MCP server
 * Tests all tools with real API calls
 */

import { describe, it, expect, beforeAll } from "vitest";
import { createMCPServer } from "../src/server.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";

describe("Live E2E Tests (through MCP server)", () => {
  let server: Server;

  beforeAll(() => {
    server = createMCPServer();
  });

  it("should search for ibuprofeno in Córdoba (CP 5000)", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "search_products",
        arguments: {
          query: "ibuprofeno",
          postalCode: "5000",
          limit: 3,
        },
      },
    });

    expect(result).toBeDefined();
    expect(result.content).toBeDefined();
    expect(result.content[0].type).toBe("text");

    const data = JSON.parse(result.content[0].text);
    console.log("\n=== search_products result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.products).toBeDefined();
    expect(Array.isArray(data.products)).toBe(true);
    expect(data.products.length).toBeGreaterThan(0);
    expect(data.query).toBe("ibuprofeno");
    expect(data.postalCode).toBe("5000");

    // Check product structure
    const firstProduct = data.products[0];
    expect(firstProduct.productId).toBeDefined();
    expect(firstProduct.productName).toBeDefined();
    expect(firstProduct.price).toBeGreaterThan(0);
    expect(firstProduct.currency).toBe("ARS");
  }, 15000);

  it("should get product details by productId", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    // Using Ibuprofeno 400 x 20 from research
    const result = await handler({
      method: "tools/call",
      params: {
        name: "get_product",
        arguments: {
          productId: "240916",
          postalCode: "5000",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== get_product result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.productId).toBe("240916");
    expect(data.productName).toContain("Ibuprofeno");
    expect(data.price).toBeGreaterThan(0);
    expect(data.skuId).toBeDefined();
    expect(data.ean).toBeDefined();
  }, 15000);

  it("should resolve location for Córdoba (5000)", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "resolve_location",
        arguments: {
          postalCode: "5000",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== resolve_location(5000) result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.postalCode).toBe("5000");
    expect(data.hasDeliverySellers).toBe(true);
    expect(data.sellers).toBeDefined();
    expect(data.sellers.length).toBeGreaterThan(0);
    expect(data.salesChannel).toBe(4);
  }, 15000);

  it("should resolve location for CABA (1425)", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "resolve_location",
        arguments: {
          postalCode: "1425",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== resolve_location(1425) result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.postalCode).toBe("1425");
    expect(data.hasDeliverySellers).toBe(true);
    expect(data.sellers.length).toBeGreaterThan(0);
  }, 15000);

  it("should resolve location for Resistencia (3500) - no delivery", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "resolve_location",
        arguments: {
          postalCode: "3500",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== resolve_location(3500) result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.postalCode).toBe("3500");
    // May or may not have delivery sellers - check what we get
    console.log(`Has delivery sellers: ${data.hasDeliverySellers}`);
  }, 15000);

  it("should list bank promotions", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "list_bank_promos",
        arguments: {
          bank: "Galicia",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== list_bank_promos result (Galicia) ===");
    console.log(
      JSON.stringify(
        { promoCount: data.promos.length, firstThree: data.promos.slice(0, 3) },
        null,
        2
      )
    );

    expect(data.promos).toBeDefined();
    expect(Array.isArray(data.promos)).toBe(true);
    expect(data.disclaimer).toBeDefined();

    if (data.promos.length > 0) {
      const firstPromo = data.promos[0];
      expect(firstPromo.bank).toBeDefined();
    }
  }, 15000);

  it("should list coupons", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "list_coupons",
        arguments: {
          includeExpired: true,
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== list_coupons result ===");
    console.log(
      JSON.stringify(
        { couponCount: data.coupons.length, coupons: data.coupons },
        null,
        2
      )
    );

    expect(data.coupons).toBeDefined();
    expect(Array.isArray(data.coupons)).toBe(true);
    expect(data.disclaimer).toBeDefined();
  }, 15000);

  it("should build cart link with regional seller", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "build_cart_link",
        arguments: {
          items: [
            {
              skuId: "240916",
              quantity: 1,
              productName: "Ibuprofeno 400 x 20 Comp",
            },
          ],
          postalCode: "5000",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== build_cart_link result (with postalCode) ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.url).toBeDefined();
    expect(data.url).toContain("/checkout/cart/add");
    expect(data.seller).toBeDefined();
    expect(data.salesChannel).toBeDefined();
    expect(data.warnings).toBeDefined();
  }, 15000);

  it("should build cart link without postalCode (default seller)", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "build_cart_link",
        arguments: {
          items: [
            {
              skuId: "240916",
              quantity: 1,
              productName: "Ibuprofeno 400 x 20 Comp",
            },
          ],
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== build_cart_link result (no postalCode) ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.url).toBeDefined();
    expect(data.seller).toBe("1");
    expect(data.salesChannel).toBe(1);
  }, 15000);

  it("should compare best value with promotions", async () => {
    const handler = server["_requestHandlers"].get("tools/call");
    if (!handler) throw new Error("No tools/call handler");

    const result = await handler({
      method: "tools/call",
      params: {
        name: "compare_best_value",
        arguments: {
          productId: "240916",
          dayOfWeek: "jueves",
          bank: "Galicia",
          postalCode: "5000",
        },
      },
    });

    expect(result).toBeDefined();
    const data = JSON.parse(result.content[0].text);
    console.log("\n=== compare_best_value result ===");
    console.log(JSON.stringify(data, null, 2));

    expect(data.productId).toBe("240916");
    expect(data.price).toBeGreaterThan(0);
    expect(data.applicablePromos).toBeDefined();
    expect(Array.isArray(data.applicablePromos)).toBe(true);
    expect(data.notes).toBeDefined();
  }, 15000);
});
