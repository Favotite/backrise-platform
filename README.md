# Backrise — fresh project starter

A fresh Next.js 15 + TypeScript implementation scaffold based on the seven-page VentureLink design reference, rebranded as Backrise. The visual direction uses navy, teal and warm gold, compact typography, restrained decoration and responsive layouts.

## Run locally

1. Install Node.js LTS (Node 20 or 22 recommended).
2. Open this folder in PowerShell or a terminal.
3. Run `npm install` (on Windows PowerShell you can use `npm.cmd install`).
4. Copy `.env.example` to `.env.local` and fill in Supabase values.
5. Run `npm run dev` (Windows: `npm.cmd run dev`).
6. Open http://localhost:3000.

## Included routes

- `/` home page
- `/discover` searchable opportunity discovery and category filter
- `/listing/[id]` sample listing details
- `/register`, `/login` Supabase email/password auth entry points
- `/post` listing form UI
- `/verification` verification explanation and NGN/USD selector
- `/messages`, `/connections`, `/notifications`, `/profile`, `/settings`
- `/admin` admin entry placeholder
- `/terms`, `/privacy`
- `/sitemap.xml`, `/robots.txt`

## Supabase setup

1. Create a Supabase project.
2. Copy Project URL and anon/publishable key to `.env.local`.
3. Run `supabase/schema.sql` in the Supabase SQL Editor.
4. Configure Auth email settings and private Storage buckets for identity documents and private attachments.
5. Add and test complete RLS policies before using real member data.

**Important:** The SQL file is an initial schema and baseline policy set, not a completed security audit. Protected business information should be moved to a separate table or secure server-side RPC with explicit checks for active identity verification AND owner approval. Never expose identity-document paths or privileged admin data to normal clients. Admin roles must be granted through trusted server-side claims, not user-editable profile fields. Configure secure storage policies and test with multiple accounts.

## Payments

The included server routes demonstrate Paystack NGN transaction initialization and provider-side reference verification. Add `PAYSTACK_SECRET_KEY` server-side only. Use test credentials first. Before production, complete authenticated-user binding, amount/purpose validation, idempotent webhook handling, database transaction recording, refunds/disputes and receipt handling. Do not treat a browser callback as proof of payment; rely on signed provider webhooks and server-side verification.

The USD option is intentionally not wired to a fixed conversion number. Add a trusted server-side FX source, disclose the rate/time, and confirm Paystack account/country/currency support for the target markets before enabling international checkout. The displayed USD option is a design placeholder until this is configured.

## Current implementation status — read before launch

This ZIP is a complete **starter codebase and visual page scaffold**, not a production-ready launch. Auth calls can connect once Supabase is configured. The discover page uses sample data. Listing form, connection requests, protected access approvals, messaging persistence/attachments, notification workflows, admin review queue, verification-document upload, promotion entitlement and complete webhook-to-database payment fulfilment still require implementation and end-to-end testing. No real identity documents or live payments should be submitted to this starter as-is.

## Product rules captured

- Account registration and sign-in are free and do not require identity verification.
- Identity verification is optional and costs NGN 5,000 per month in Nigeria; international pricing should be the USD equivalent from a current rate.
- Paying does not guarantee approval; an authorised administrator reviews identity.
- Investors may verify as individuals without owning a business; business verification is a separate workflow.
- Protected listing information requires active identity verification plus the listing owner's approval.
- Private messaging is only available after an accepted connection.
- Promoted listing price: NGN 500 for seven days; promotion is visibility, not a funding guarantee.
- Backrise is not an adviser, broker, fund manager or escrow service and does not guarantee funding or returns.

## SEO

Global metadata, page title template, Open Graph/Twitter defaults, `robots.ts` and `sitemap.ts` are included. Before launch, set `NEXT_PUBLIC_SITE_URL` to the real canonical domain, add a designed social preview image, add canonical metadata for dynamic listing pages, and publish only pages/listings that should be indexed.
