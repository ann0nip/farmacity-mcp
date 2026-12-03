/**
 * Find deliverable products for testing
 */

import { createMCPServer } from "../src/server.js";

async function findDeliverableProduct() {
  const server = createMCPServer();
  const handler = server["_requestHandlers"].get("tools/call");
  if (!handler) throw new Error("No handler");

  // Search for common household/cosmetic items that are likely deliverable
  const searches = ["crema", "shampoo", "jabon"];

  for (const query of searches) {
    console.log(`\n=== Searching: ${query} ===`);
    
    try {
      const result = await handler({
        method: "tools/call",
        params: {
          name: "search_products",
          arguments: {
            query,
            postalCode: "5000",
            limit: 10,
          },
        },
      });

      const data = JSON.parse(result.content[0].text);
      
      // Find first product without "Solo retiro en tienda"
      const deliverable = data.products.find((p: any) => 
        !p.availabilityNotes.some((note: string) => note.includes("Solo retiro"))
      );

      if (deliverable) {
        console.log("FOUND DELIVERABLE PRODUCT:");
        console.log(JSON.stringify({
          productId: deliverable.productId,
          productName: deliverable.productName,
          skuId: deliverable.skuId,
          price: deliverable.price,
          currency: deliverable.currency,
          availabilityNotes: deliverable.availabilityNotes,
          promoTags: deliverable.promoTags
        }, null, 2));
        return deliverable;
      }
    } catch (error) {
      console.log(`Error searching ${query}:`, (error as Error).message);
    }

    // Wait between searches
    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  console.log("\nNo deliverable product found in searches");
  return null;
}

findDeliverableProduct().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
