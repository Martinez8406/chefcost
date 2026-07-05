import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

function supabaseForUser(ctx: ToolContext) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export default defineTool({
  name: "list_invoices",
  title: "List invoices",
  description:
    "List invoices for the signed-in user. Optionally filter by ISO date range (from/to) and limit results.",
  inputSchema: {
    from: z.string().optional().describe("ISO date (YYYY-MM-DD) inclusive lower bound for invoice_date."),
    to: z.string().optional().describe("ISO date (YYYY-MM-DD) inclusive upper bound for invoice_date."),
    limit: z.number().int().min(1).max(200).optional().describe("Max rows to return (default 50)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to, limit }, ctx) => {
    if (!ctx.isAuthenticated())
      return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    let q = supabaseForUser(ctx)
      .from("invoices")
      .select("id, invoice_number, invoice_date, supplier_name, total_gross, edited_total_gross, page_count, created_at")
      .order("invoice_date", { ascending: false })
      .limit(limit ?? 50);
    if (from) q = q.gte("invoice_date", from);
    if (to) q = q.lte("invoice_date", to);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      structuredContent: { invoices: data ?? [] },
    };
  },
});
