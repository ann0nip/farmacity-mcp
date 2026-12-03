# Farmacity MCP

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/your-username/farmacity-mcp)

Unofficial, open-source [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for **Farmacity** (Argentina). Search products, check prices, compare promotions, and generate cart links — all read-only, with checkout always completed manually by the user.

**🚨 IMPORTANT DISCLAIMER:**
- This is **NOT** an official Farmacity service and is **NOT affiliated with Farmacity**
- For **personal, non-commercial use only**
- Read-only operations; **no login, no account access, no automated checkout**
- The server may break if Farmacity changes their website structure
- Always complete purchases **manually** in your browser
- Bank promotions are reimbursements, not shelf discounts
- Cart links follow documented VTEX patterns but are **unverified** — test before relying on them

---

## ✨ Features

### Available Tools

| Tool | Description |
|------|-------------|
| **`search_products`** | Search Farmacity catalog by keyword. Returns product cards with prices, availability, promo tags, and installment info. |
| **`get_product`** | Get detailed info for a specific product by `productId` or EAN barcode. |
| **`resolve_location`** | Convert Argentine postal code (CP) to delivery zone and available sellers. Essential for regional cart links. |
| **`list_bank_promos`** | List current bank promotions (Galicia, MODO, Mercado Pago, etc.). Filter by bank or day of week. **Note:** These are reimbursements, not checkout discounts. |
| **`list_coupons`** | List coupons from Farmacity's cuponera. Applying them requires manual login at checkout. |
| **`build_cart_link`** | Generate a VTEX cart deep link with pre-filled items. User opens in browser to complete checkout. |
| **`compare_best_value`** | Calculate price-per-unit, identify applicable promos (web discounts, 2x1, bank reimbursements), and estimate savings. |

### Stateless & User-Agnostic
- **No stored user data**: All parameters (e.g., `postalCode`, `bank`) passed per request
- **No default location**: If `postalCode` is missing, you get a clear error prompting the bot to ask the user
- **No authentication**: Farmacity's public catalog APIs don't require login for search/prices

### Gentle on Farmacity
- Caching (5–10 min for catalog/promos)
- 10-second timeouts
- Descriptive User-Agent
- Small retry with backoff only for transient errors
- No aggressive crawling

---

## 🚀 Quick Start

### Local Development (stdio transport)

1. **Clone and install:**
   ```bash
   git clone https://github.com/your-username/farmacity-mcp.git
   cd farmacity-mcp
   npm install
   ```

2. **Run locally:**
   ```bash
   npm run dev
   ```

3. **Connect from an MCP client** (e.g., [Claude Desktop](https://claude.ai/download)):
   Add to your MCP settings file:
   ```json
   {
     "mcpServers": {
       "farmacity": {
         "command": "node",
         "args": ["/absolute/path/to/farmacity-mcp/dist/index.js"]
       }
     }
   }
   ```

   Or during development with `tsx`:
   ```json
   {
     "mcpServers": {
       "farmacity": {
         "command": "npx",
         "args": ["tsx", "/absolute/path/to/farmacity-mcp/src/index.ts"]
       }
     }
   }
   ```

### Deploy to Cloudflare Workers (HTTP transport)

**Prerequisites:**
- [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) installed

**Deploy:**

```bash
npm install
npm run build
wrangler login
wrangler deploy
```

Your MCP server will be available at `https://farmacity-mcp.your-subdomain.workers.dev`

**Connect from MCP client over HTTP:**
```json
{
  "mcpServers": {
    "farmacity": {
      "url": "https://farmacity-mcp.your-subdomain.workers.dev"
    }
  }
}
```

**Or use the Deploy Button:**

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/your-username/farmacity-mcp)

---

## 📚 Usage Examples

### Search for products
```json
{
  "tool": "search_products",
  "arguments": {
    "query": "ibuprofeno",
    "postalCode": "5000",
    "limit": 10
  }
}
```

Returns product cards with:
- Product name, brand, image, URL
- Current price, list price, discount %
- Promo tags (2x1, Solo Web, etc.)
- Availability notes (Solo retiro en tienda, Requiere receta)
- Max installments

### Resolve location
```json
{
  "tool": "resolve_location",
  "arguments": {
    "postalCode": "5000"
  }
}
```

Returns:
- `regionId` for the zone
- Available sellers (e.g., `farmacityarsuc318` for Córdoba)
- Sales channel (usually `4` for branch sellers)
- Warnings if no delivery available (e.g., CP 3500 Resistencia)

### List bank promotions
```json
{
  "tool": "list_bank_promos",
  "arguments": {
    "bank": "Galicia",
    "dayOfWeek": "jueves"
  }
}
```

Returns structured promo data:
- Bank, card type, promotion text
- Days of week, channel (ONLINE/SUCURSAL)
- Legal terms and disclaimers

### Build cart link
```json
{
  "tool": "build_cart_link",
  "arguments": {
    "items": [
      { "skuId": "240916", "quantity": 2, "productName": "Ibuprofeno 400" }
    ],
    "postalCode": "5000"
  }
}
```

Returns:
- VTEX cart URL with pre-filled items
- Regional seller and sales channel
- Warnings about manual verification

**⚠️ User must open the link in their browser and complete checkout manually.**

### Compare best value
```json
{
  "tool": "compare_best_value",
  "arguments": {
    "productId": "240916",
    "dayOfWeek": "jueves",
    "bank": "Galicia"
  }
}
```

Returns:
- Price per unit (mg, ml, etc.)
- Applicable promos (web discounts, 2x1, bank reimbursements)
- Estimated final price (if bank promo applies)
- Detailed notes

---

## 🛠️ Development

### Run tests
```bash
# Parser tests (no network, use fixtures)
npm test

# Optional live API tests (skipped by default)
npm test -- --run tests/live.test.ts
```

### Build
```bash
npm run build
```

### Lint & format
```bash
npm run lint
npm run format
```

---

## 🌍 Regionalization

Farmacity uses **regional sellers** (white-label branches) in VTEX. The same product may have different availability and sellers based on postal code:

- **CP 5000** (Córdoba): `farmacityarsuc318` (Sabattini), sales channel `4`
- **CP 1425** (CABA): Multiple sellers (suc35, suc355, etc.), sales channel `4`
- **CP 3500** (Resistencia): Branches exist but **no delivery sellers** via API (pickup only)

**Recommendation:** Always provide `postalCode` when calling tools to get accurate regional info. The default seller (`1`, Farmacity SA) may not reflect local availability.

---

## ⚖️ Legal & Terms of Service

### Farmacity's Terms ([source](https://www.farmacity.com/farmacity/terminos-y-condiciones))

- Content and databases are Farmacity's property
- Automated/robotic use may be restricted
- `/api/checkout/*` is disallowed by robots.txt

### This MCP Server

- Uses **public catalog endpoints only** (not disallowed by robots.txt)
- **No checkout automation**: never touches `/api/checkout/orderForms` or `/checkout/cart/add` from the server
- Respects rate limits, caching, and timeout best practices
- Provides cart **links** for the user to open manually

**Risk:** Farmacity may restrict access or change their API structure at any time. This is not official integration.

**Not legal advice.** Use at your own risk. Consider requesting official permission from Farmacity for production use.

---

## 🤝 Contributing

Contributions welcome! Please:

1. Fork the repo
2. Create a feature branch
3. Add tests for new functionality
4. Submit a pull request

### Verified vs. Unverified Items

**✅ Verified (from research notes):**
- Legacy Catalog Search (`/api/catalog_system/pub/products/search`)
- Region resolution (`/api/checkout/pub/regions`)
- Bank promos page structure (`/farmacity/medios-de-pago` with `jsonData`)
- Product search by `productId` (pattern verified)

**⚠️ Unverified:**
- Cart deep link with regional seller (`/checkout/cart/add?sku=...&seller=...&sc=...`) — documented VTEX pattern but not browser-tested
- EAN lookup (`fq=ean:...`) — documented but not retested in research
- Per-branch stock accuracy (catalog shows `99999` placeholder)
- Price variation by region (research saw no difference in catalog, but checkout may differ)

---

## 📄 License

MIT License — see [LICENSE](LICENSE) file.

---

## 🙏 Acknowledgments

- Research based on VTEX IO platform documentation
- Inspired by prior art: [crafter-station/farmacia](https://github.com/crafter-station/farmacia), [tote-hq/solana](https://github.com/tote-hq/solana)
- MCP framework by [Anthropic](https://modelcontextprotocol.io)

---

## 📞 Support

**This is an unofficial project.** For issues with this MCP server, open a GitHub issue. For Farmacity account or order issues, contact [Farmacity support](https://www.farmacity.com/contacto).

---

**Made with ❤️ for the Argentine developer community**

---

# Versión en Español

## Servidor MCP No Oficial para Farmacity (Argentina)

Este es un servidor del Protocolo de Contexto para Modelos (MCP) **no oficial** para Farmacity. Permite buscar productos, consultar precios, comparar promociones bancarias y generar links de carrito — todo en modo solo lectura. El checkout **siempre** se completa manualmente en el navegador del usuario.

### ⚠️ Importante
- **NO es un servicio oficial de Farmacity**
- Solo para uso personal, no comercial
- Sin login, sin cuenta, sin checkout automático
- Las promociones bancarias son reintegros, no descuentos en el precio de góndola
- El servidor puede fallar si Farmacity cambia su sitio web

### Herramientas Disponibles
- `search_products`: Buscar productos por palabra clave
- `get_product`: Obtener info de un producto por ID o código EAN
- `resolve_location`: Resolver código postal a zona de entrega y sucursales
- `list_bank_promos`: Listar promociones bancarias (Galicia, MODO, Mercado Pago)
- `list_coupons`: Listar cupones de la cuponera (requieren login manual)
- `build_cart_link`: Generar link de carrito prefijado (el usuario lo abre en su navegador)
- `compare_best_value`: Calcular precio por unidad y promociones aplicables

### Regionalización
Farmacity usa sucursales regionalizadas. Proporciona siempre el código postal (CP) para obtener info precisa:
- **CP 5000** (Córdoba): farmacityarsuc318, canal 4
- **CP 1425** (CABA): Múltiples sucursales, canal 4
- **CP 3500** (Resistencia): Sin sellers de delivery en API (solo retiro)

### Despliegue
Ver instrucciones arriba en inglés. Funciona igual en Cloudflare Workers o localmente con stdio.

### Licencia
MIT — código abierto y gratuito.
