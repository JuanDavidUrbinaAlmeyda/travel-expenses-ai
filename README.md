# Travel expenses, read by AI and checked by rules

A small full-stack demo. An employee adds a photo of a receipt, a model reads it, a policy decides what can be reimbursed, and an approver signs off.

![An approved trip: receipts grouped by day, next to the stamped settlement](docs/trip.png)

![A receipt photo with the fields that were read highlighted, next to the form to correct them](docs/receipt.png)

## The problem

Checking travel receipts by hand is slow. Someone types each one, compares it with the policy, looks for duplicates and works out what to pay. A model can do the typing. It should not be the one deciding about the money.

## How it works

1. **Read.** Claude Haiku 5.5 turns the photo into structured data, with a confidence for each key field. If the photo is not legible or a key field is below 0.85, Claude Sonnet 5.6 reads it again.
2. **Check.** Five rules in plain TypeScript block, warn or deduct: incomplete receipt, date outside the trip, item not covered, daily meal limit and duplicate.
3. **Confirm.** Doubtful fields are highlighted until a person confirms or corrects them. Totals update while they type.
4. **Approve.** The server runs the same rules again before accepting the trip, and logs every step.

```
web (React)  ──▶  api (Fastify)  ──▶  PostgreSQL
     │                 │
     └──── shared ─────┘──▶  Claude (only when live reading is on)
   rules, types, schemas
```

## Decisions and tradeoffs

- **The model reads, the code decides.** Rules are predictable, testable and easy to explain to the person whose expense was cut. The model labels an item as alcohol; the policy decides that alcohol is not paid.
- **Two models instead of one.** Most receipts are easy, so the cheaper model goes first. The cost is that a confident mistake by the first model is not read again.
- **The same rules on both sides.** The browser runs them for instant feedback. The server's result is the one that counts.
- **Real sessions, public accounts.** Passwords are hashed with scrypt, the session lives in an httpOnly cookie, the database only stores the cookie's hash, and five failed attempts close the door for five minutes. The demo password is shown on the sign-in page on purpose. A real product would also need password recovery and user management.
- **A sandbox per browser.** Everyone gets a private copy of the data for up to 24 hours. It outlives the session, so one visitor can submit a trip as the employee and approve it as the approver.
- **One request at a time per trip.** Each change locks the trip's row, so a double click or two open tabs cannot submit or approve it twice.
- **An embedded database on a laptop.** PGlite runs PostgreSQL inside the process, so there is nothing to install. With `DATABASE_URL` the app uses a PostgreSQL server.

## Run it

You need Node 24 or later.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and pick an account. The samples work without any key.

To read your own receipts, copy `.env.example` to `.env`, set `LIVE_READING=true` and add an Anthropic API key. Each reading makes one or two paid API calls.

```bash
npm test            # rules, API and reader
npm run typecheck
npm run e2e         # full visit on desktop and phone, with accessibility checks
```

The browser tests need `npx playwright install chromium` once, or `PW_CHANNEL=chrome` to use an installed Chrome.

## Sample data

The company, people, merchants and receipts are invented, and the photos are drawn by `api/scripts/make-receipts.ts`. The sample readings are simulated: they were written by hand, and the app says so on each receipt. The code that calls Claude is covered by tests with a fake client, but it hasn't been run against the real API yet. `npm run readings:record -w api` replaces them with results from the real models.

## Design

The screens use Plano, a small design system I made for my portfolio demos. `web/src/plano` is a copy of it, so this repository runs on its own. What is specific to this app, like the printed settlement and the highlighter over the photo, lives outside that folder.

## Stack

React 19, Vite, Tailwind CSS 4, Fastify, PostgreSQL, Drizzle, Zod, Claude API, Vitest, Playwright.
