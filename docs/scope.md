# Travel expenses with AI receipt reading: scope

Portfolio demo 1 of 5 · December 28, 2026 · Status: approved December 28, 2026

## Purpose

Show, in a two-minute visit, that Juan David can design and ship a full-stack product with a useful AI step in it. Visitors are recruiters, engineers and potential clients.

## What a visitor does

1. Opens the link and lands in a sample trip, with no sign-up.
2. Adds a sample receipt and sees what the AI read, with a confidence level on each field.
3. Corrects a doubtful field and watches the policy checks and totals update.
4. Submits the trip, switches to the approver view, and approves it or returns it with a note.

```
Trip: Site visit, Denver · Mar 3-6               View as: [Employee] Approver
-----------------------------------------------------------------------------
Receipts                          | Harbor Grill · Mar 4
 Harbor Grill     $64.00  Deduct  | [receipt image]   Total   $64.00   high
 City Taxi        $18.50  OK      |                   Date    Mar 4    high
 Hotel Aspen     $212.00  Check   |                   Number  A-1043   low
 + Add receipt                    | Policy: alcohol is not covered (-$14.00)
-----------------------------------------------------------------------------
Claimed $294.50     Deducted $14.00     To reimburse $280.50       [Submit]
```

## What gets built

- **Three views:** trip, receipt review and approvals. They work on phone and desktop.
- **AI reading:** Claude Haiku 5.5 reads each receipt into a fixed structure. If a key field has low confidence, Claude Sonnet 5.6 reads it again.
- **Five policy rules:** unreadable or incomplete receipt, date outside the trip, item not covered, daily meal limit, and duplicate receipt. Each one blocks, warns or deducts.
- **Four statuses:** draft, submitted, returned and approved. The server enforces who can do what, and logs each change.
- **Private sandbox per visitor:** everyone gets their own copy of the sample data. Copies older than 24 hours are removed.

## Stack

React 19, Vite, TypeScript and Tailwind 4 · Fastify · PostgreSQL with Drizzle · Zod schemas shared by both sides · Vitest and Playwright. Hosted on Vercel and Neon. On a laptop it runs with an embedded database, so `npm install` and `npm run dev` are enough.

## Left out

Passwords and user management, admin screens, emails, PDF export, several currencies, tax rules and offline use.

## Decisions

- **Build approach:** new, small code based on the general idea. Trimming a copy of the original would be slower and could expose company data. A screens-only mockup would not show back-end work.
- **The public site uses only sample receipts.** Their readings are recorded from real runs and labeled as recorded. This avoids API costs and strangers uploading personal documents. Anyone who runs the code with their own API key can read their own receipts.
- **Everything is fictional:** the company (working name "Northvale Services"), people, receipts and policy limits. The original's code, documents, texts and test results are not used.
- **Language:** English for the app, code and README.

## Done when

- A new visitor can complete the four steps above on the live site, on a phone and on a computer.
- Tests pass for every rule, the submit and approve flow, sandbox separation, and one full run in the browser.
- The README covers the problem, a screenshot, the architecture, the main decisions and tradeoffs, and how to run it.
- A scan of the files and the Git history finds no company names, real data or secrets.
- Juan David has reviewed it and approved publishing.

## Size and order

About 3,000 lines including tests, in four steps: rules and data, API and AI reading, screens, then review and publishing.
