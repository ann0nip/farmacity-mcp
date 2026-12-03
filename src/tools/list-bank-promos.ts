/**
 * list_bank_promos tool implementation
 * Parses structured data from /farmacity/medios-de-pago page
 */

import { fetchBankPromosPage } from "../farmacity-api.js";
import type { BankPromo } from "../types.js";

export interface ListBankPromosArgs {
  bank?: string;
  dayOfWeek?: string;
}

interface RawPromoData {
  Logo?: string;
  Tarjeta?: string;
  Banco?: string;
  Nombre?: string;
  Cuotas?: string;
  Interés?: string;
  TNA?: string;
  TEA?: string;
  CFT?: string;
  TEM?: string;
  Tienda?: string;
  Promoción?: string;
  Legales?: string;
}

function parseChannel(tienda?: string): "ONLINE" | "SUCURSAL" | "BOTH" {
  if (!tienda) return "BOTH";
  const upper = tienda.toUpperCase();
  if (upper.includes("ONLINE") && upper.includes("SUCURSAL")) return "BOTH";
  if (upper.includes("ONLINE")) return "ONLINE";
  if (upper.includes("SUCURSAL")) return "SUCURSAL";
  return "BOTH";
}

function parseDaysOfWeek(text?: string): string[] {
  if (!text) return [];

  const days: string[] = [];
  const lowerText = text.toLowerCase();

  const dayMap: Record<string, string> = {
    lunes: "Lunes",
    martes: "Martes",
    miércoles: "Miércoles",
    miercoles: "Miércoles",
    jueves: "Jueves",
    viernes: "Viernes",
    sábado: "Sábado",
    sabado: "Sábado",
    domingo: "Domingo",
  };

  for (const [key, value] of Object.entries(dayMap)) {
    if (lowerText.includes(key)) {
      days.push(value);
    }
  }

  if (lowerText.includes("todos los días") || lowerText.includes("todos los dias")) {
    return ["Todos los días"];
  }

  return days;
}

export async function listBankPromosTool(
  args: ListBankPromosArgs
): Promise<{ promos: BankPromo[]; disclaimer: string; lastUpdated: string; warning?: string }> {
  const { bank, dayOfWeek } = args;

  const html = await fetchBankPromosPage();

  // Extract jsonData from the page
  const jsonDataMatch = html.match(/jsonData\s*=\s*(\[[\s\S]*?\]);/);

  if (!jsonDataMatch) {
    // Page structure has changed - return empty with warning
    return {
      promos: [],
      disclaimer:
        "Bank promotions page structure has changed and cannot be parsed automatically. " +
        "Please visit https://www.farmacity.com/farmacity/medios-de-pago directly to see current promotions.",
      lastUpdated: new Date().toISOString(),
      warning:
        "The bank promotions page no longer contains the expected jsonData structure. " +
        "This tool was based on the page structure as of early December 2026, which appears to have been updated.",
    };
  }

  let rawData: RawPromoData[];
  try {
    rawData = JSON.parse(jsonDataMatch[1]) as RawPromoData[];
  } catch (error) {
    throw new Error("Failed to parse bank promos data: " + (error as Error).message);
  }

  // Filter to only rows with actual promotions
  const promosWithText = rawData.filter((row) => row.Promoción && row.Promoción.trim().length > 0);

  let promos: BankPromo[] = promosWithText.map((row) => ({
    bank: row.Banco || "Unknown",
    card: row.Tarjeta || row.Nombre || "",
    name: row.Nombre || "",
    promotion: row.Promoción,
    legal: row.Legales,
    installments: row.Cuotas,
    interest: row.Interés,
    channel: parseChannel(row.Tienda),
    daysOfWeek: parseDaysOfWeek(row.Promoción),
  }));

  // Apply filters
  if (bank) {
    const bankLower = bank.toLowerCase();
    promos = promos.filter((p) => p.bank.toLowerCase().includes(bankLower));
  }

  if (dayOfWeek) {
    const dayLower = dayOfWeek.toLowerCase();
    promos = promos.filter(
      (p) =>
        !p.daysOfWeek ||
        p.daysOfWeek.length === 0 ||
        p.daysOfWeek.some((d) => d.toLowerCase().includes(dayLower)) ||
        p.daysOfWeek.includes("Todos los días")
    );
  }

  return {
    promos,
    disclaimer:
      "Bank promotions are typically reimbursements applied to your bank account or credit card statement, " +
      "not discounts at checkout. Always verify terms and conditions. Dates and limits may apply.",
    lastUpdated: new Date().toISOString(),
  };
}
