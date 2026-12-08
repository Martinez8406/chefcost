# ChefCosts

ChefCosts is a food-cost and inventory app for a restaurant kitchen. You upload supplier invoices or receipts, an AI edge function reads them, and the app keeps a monthly picture of purchases, staff-meal consumption, and how that spend compares with revenue you enter.

## Features

- Email and password sign-in. Signing up requires an email on an allowlist that an admin maintains.
- Upload a supplier invoice or receipt as a PDF, JPG, or PNG, including up to five pages of one document. The `extract-invoice` edge function sends the pages to the Lovable AI gateway (Gemini) and returns the supplier, date, document number, gross total, and line items.
- Review the extraction as a table or as JSON, correct the gross amount, and save the invoice onto a month.
- Monthly food cost. The screen subtracts staff-meal usage from invoice gross totals, divides that by revenue you type in, labels the percentage, and can download a PDF for the month.
- Staff-meal entries, including a short free-text note that `parse-staff-usage` matches against invoice line items.
- Price alerts that compare product prices in the selected month with the previous month.
- Inventory quantities with yellow and red thresholds, stock groups, and product name aliases.
- Interface copy in Polish (the default), English, and Ukrainian.
- A read-only MCP server (`chefcost-mcp`) for the signed-in user: list invoices, fetch one invoice with its lines, list staff-usage entries, and list stock groups. That server signs the user in with Supabase OAuth.
- An admin page for the email allowlist. Admin is a row in `user_roles`, checked with `has_role`.
- `admin-reset-password`, an edge function that sets a user's password. It accepts the call only from a signed-in admin.

## Tech stack

- [Lovable](https://lovable.dev) for the app shell, the Vite plugin (`lovable-tagger` and `@lovable.dev/mcp-js`), and the AI gateway used by invoice and staff-usage parsing
- Vite, React, and TypeScript
- Tailwind CSS and shadcn/ui
- Supabase Auth, Postgres with row level security, and Edge Functions
- TanStack Query, Zod, date-fns, and jsPDF

`LOVABLE_API_KEY` is read from the edge function environment. It is not stored in this repository.

## Run locally

You need Node.js and npm, plus a Supabase project that already has this schema and these edge functions deployed. `npm run dev` serves the frontend only. The dev server is [http://localhost:8080](http://localhost:8080).

```sh
npm install
cp .env.example .env
```

Fill `.env` with the public client values from the Supabase project (Project Settings, API):

- `VITE_SUPABASE_PROJECT_ID`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The Vite app uses the anon/publishable key. Keep the service role key out of `.env` and out of the browser.

```sh
npm run dev
```

## Author

Built by Marcin Koniuszko with AI-assisted development.
