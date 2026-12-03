/**
 * Cloudflare Workers entry point (Streamable HTTP transport)
 * Deploys as: wrangler deploy
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ErrorCode,
} from "@modelcontextprotocol/sdk/types.js";
import { createMCPServer } from "./server.js";

export default {
  async fetch(request: Request): Promise<Response> {
    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    // Only allow POST requests to the MCP endpoint
    if (request.method !== "POST") {
      return new Response("Method not allowed. Use POST for MCP requests.", {
        status: 405,
        headers: {
          "Content-Type": "text/plain",
        },
      });
    }

    try {
      const body = (await request.json()) as {
        jsonrpc?: string;
        method?: string;
        params?: unknown;
        id?: string | number | null;
      };

      // Validate it's a JSON-RPC request
      if (!body.jsonrpc || body.jsonrpc !== "2.0") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            error: {
              code: -32600,
              message: "Invalid Request: jsonrpc must be '2.0'",
            },
            id: body.id || null,
          }),
          {
            status: 400,
            headers: {
              "Content-Type": "application/json",
              "Access-Control-Allow-Origin": "*",
            },
          }
        );
      }

      const server = createMCPServer();

      // Handle the request based on method
      let result;

      if (body.method === "tools/list") {
        // Call the list tools handler directly through the server's request handler
        const response = await server["_requestHandlers"].get("tools/list")?.({
          method: "tools/list",
          params: body.params || {},
        });
        result = response;
      } else if (body.method === "tools/call") {
        const response = await server["_requestHandlers"].get("tools/call")?.({
          method: "tools/call",
          params: body.params as any,
        });
        result = response;
      } else {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            error: {
              code: -32601,
              message: `Method not found: ${body.method}`,
            },
            id: body.id || null,
          }),
          {
            status: 404,
            headers: {
              "Content-Type": "application/json",
              "Access-Control-Allow-Origin": "*",
            },
          }
        );
      }

      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          result,
          id: body.id || null,
        }),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    } catch (error) {
      console.error("Worker error:", error);

      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message:
              error instanceof Error ? error.message : "Internal server error",
          },
          id: null,
        }),
        {
          status: 500,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }
  },
};
