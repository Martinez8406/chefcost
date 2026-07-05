import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listInvoices from "./tools/list-invoices";
import getInvoice from "./tools/get-invoice";
import listStaffUsages from "./tools/list-staff-usages";
import listStockGroups from "./tools/list-stock-groups";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "chefcost-mcp",
  title: "ChefCost MCP",
  version: "0.1.0",
  instructions:
    "Tools for ChefCost — a restaurant food-cost app. Use these tools to read the signed-in user's invoices, staff meal usage entries, and inventory stock groups.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listInvoices, getInvoice, listStaffUsages, listStockGroups],
});
