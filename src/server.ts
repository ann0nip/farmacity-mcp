/**
 * Shared MCP server setup
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { searchProductsTool } from "./tools/search-products.js";
import { getProductTool } from "./tools/get-product.js";
import { resolveLocationTool } from "./tools/resolve-location.js";
import { listBankPromosTool } from "./tools/list-bank-promos.js";
import { listCouponsTool } from "./tools/list-coupons.js";
import { buildCartLinkTool } from "./tools/build-cart-link.js";
import { compareBestValueTool } from "./tools/compare-best-value.js";

export function createMCPServer() {
  const server = new Server(
    {
      name: "farmacity-mcp",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // List available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "search_products",
          description:
            "Search for products in Farmacity catalog. Returns product cards with prices, availability, and promotions. " +
            "Note: Prices and availability shown are from the public catalog (seller 1). Regional availability may vary. " +
            "Stock quantities like 99999 are placeholders, not actual inventory.",
          inputSchema: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Search query (e.g., 'ibuprofeno', 'protector solar')",
              },
              postalCode: {
                type: "string",
                description:
                  "Optional 4-digit Argentine postal code to contextualize results (e.g., '5000' for Córdoba). " +
                  "Note: The catalog search does not currently filter by region, but this helps with subsequent operations.",
              },
              limit: {
                type: "number",
                description: "Maximum number of results to return (default: 20)",
                default: 20,
              },
              offset: {
                type: "number",
                description: "Offset for pagination (default: 0)",
                default: 0,
              },
            },
            required: ["query"],
          },
        },
        {
          name: "get_product",
          description:
            "Get detailed information about a specific product by productId or EAN. " +
            "Returns full product card with pricing, availability, and promo details.",
          inputSchema: {
            type: "object",
            properties: {
              productId: {
                type: "string",
                description: "VTEX product ID (e.g., '240916')",
              },
              ean: {
                type: "string",
                description: "Product EAN/barcode (e.g., '7798420160383')",
              },
              postalCode: {
                type: "string",
                description: "Optional 4-digit postal code for context",
              },
            },
            oneOf: [{ required: ["productId"] }, { required: ["ean"] }],
          },
        },
        {
          name: "resolve_location",
          description:
            "Resolve an Argentine postal code to find available delivery sellers and region information. " +
            "Essential for building accurate cart links. Returns sellers, sales channel, and warnings if no delivery is available. " +
            "Example: CP 5000 (Córdoba) has delivery; CP 3500 (Resistencia) may only have in-store pickup.",
          inputSchema: {
            type: "object",
            properties: {
              postalCode: {
                type: "string",
                description:
                  "4-digit Argentine postal code (e.g., '5000' for Córdoba, '1425' for CABA)",
              },
            },
            required: ["postalCode"],
          },
        },
        {
          name: "list_bank_promos",
          description:
            "List current bank promotions from Farmacity. These are typically reimbursements applied by the bank, " +
            "not discounts at checkout. Returns structured promo data with banks, days of week, channels, and legal terms. " +
            "Major banks: Galicia, MODO, Mercado Pago, etc.",
          inputSchema: {
            type: "object",
            properties: {
              bank: {
                type: "string",
                description:
                  "Optional: filter by bank name (e.g., 'Galicia', 'Mercado Pago', 'MODO')",
              },
              dayOfWeek: {
                type: "string",
                description:
                  "Optional: filter by day of week (e.g., 'jueves', 'miércoles')",
              },
            },
          },
        },
        {
          name: "list_coupons",
          description:
            "List available coupons from Farmacity's cuponera page. " +
            "Note: Using coupons requires logging into Tu Farmacity account. The MCP server cannot apply coupons; " +
            "the user must enter the code manually at checkout.",
          inputSchema: {
            type: "object",
            properties: {
              includeExpired: {
                type: "boolean",
                description:
                  "Include expired coupons in results (default: false)",
                default: false,
              },
            },
          },
        },
        {
          name: "build_cart_link",
          description:
            "Build a VTEX cart deep link for the user to open in their browser. " +
            "The link pre-fills items but requires the user to complete checkout manually. " +
            "If postalCode is provided, attempts to use regional seller; otherwise uses default. " +
            "IMPORTANT: This link is UNVERIFIED - it follows documented VTEX patterns but has not been tested in a live browser. " +
            "The user must open and verify the link themselves.",
          inputSchema: {
            type: "object",
            properties: {
              items: {
                type: "array",
                description: "Array of items to add to cart",
                items: {
                  type: "object",
                  properties: {
                    skuId: {
                      type: "string",
                      description: "SKU ID from product card",
                    },
                    quantity: {
                      type: "number",
                      description: "Quantity to add",
                    },
                    productName: {
                      type: "string",
                      description: "Optional: product name for reference",
                    },
                  },
                  required: ["skuId", "quantity"],
                },
              },
              postalCode: {
                type: "string",
                description:
                  "Optional: 4-digit postal code to resolve regional seller. Recommended for better results.",
              },
            },
            required: ["items"],
          },
        },
        {
          name: "compare_best_value",
          description:
            "Analyze a product's value proposition: calculate price per unit (mg, ml, etc.), " +
            "identify applicable promotions (web discounts, 2x1, bank promos), and estimate potential savings. " +
            "Useful for comparing similar products or understanding total cost with promotions.",
          inputSchema: {
            type: "object",
            properties: {
              productId: {
                type: "string",
                description: "VTEX product ID",
              },
              ean: {
                type: "string",
                description: "Product EAN/barcode",
              },
              postalCode: {
                type: "string",
                description: "Optional postal code for regional context",
              },
              dayOfWeek: {
                type: "string",
                description:
                  "Optional: day of week for bank promo filtering (e.g., 'jueves')",
              },
              bank: {
                type: "string",
                description:
                  "Optional: bank name for promo filtering (e.g., 'Galicia')",
              },
            },
            oneOf: [{ required: ["productId"] }, { required: ["ean"] }],
          },
        },
      ],
    };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      let result;

      switch (name) {
        case "search_products":
          result = await searchProductsTool(args as any);
          break;

        case "get_product":
          result = await getProductTool(args as any);
          break;

        case "resolve_location":
          result = await resolveLocationTool(args as any);
          break;

        case "list_bank_promos":
          result = await listBankPromosTool(args as any);
          break;

        case "list_coupons":
          result = await listCouponsTool(args as any);
          break;

        case "build_cart_link":
          result = await buildCartLinkTool(args as any);
          break;

        case "compare_best_value":
          result = await compareBestValueTool(args as any);
          break;

        default:
          throw new Error(`Unknown tool: ${name}`);
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                error: errorMessage,
                tool: name,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  });

  return server;
}
