#!/usr/bin/env node
/**
 * Local MCP server entry point (stdio transport)
 * Run with: npm run dev
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMCPServer } from "./server.js";

async function main() {
  const server = createMCPServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);

  console.error("Farmacity MCP Server running on stdio");
  console.error("Version: 0.1.0");
  console.error("Repository: github.com/your-username/farmacity-mcp");
  console.error("");
  console.error("⚠️  DISCLAIMER:");
  console.error(
    "This is an UNOFFICIAL MCP server, not affiliated with Farmacity."
  );
  console.error("For personal, non-commercial use only.");
  console.error("Checkout must always be completed manually by the user.");
  console.error("");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
