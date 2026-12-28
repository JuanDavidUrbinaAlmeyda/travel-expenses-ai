# Implementation plan

Implements [scope.md](scope.md). Built in order, one commit per task, tests first for tasks 1 to 3.

**Architecture:** npm workspaces. `shared` holds the domain types, Zod schemas and the policy rules, with no I/O. `api` is a Fastify server over PostgreSQL (PGlite on a laptop). `web` is a React app that runs the same rules for instant feedback, but the server's result is the one that counts.

## Constraints

- Money is integer cents everywhere. Dates are `YYYY-MM-DD` strings.
- The AI only reads. Coverage, limits and totals are decided by code.
- Every query is filtered by the visitor's sandbox.
- No company names, real people or real documents. English only.
- A reading is labeled "recorded" only if it came from a real model run.

## Tasks

### 1. Policy rules (`shared`)

`evaluateTrip(trip: TripInput, policy = POLICY): TripResult`

| Rule | When | Effect |
|---|---|---|
| `incomplete` | Not legible, or merchant, date or total missing | block |
| `incomplete` | A key field is below 0.85 confidence and not confirmed | warn |
| `outside-trip` | Date before the first day or after the last | warn |
| `not-covered` | Items of kind alcohol, tobacco or personal | deduct those items |
| `meal-limit` | Meals of one day, after `not-covered`, above $60.00 | deduct the excess from the later receipt |
| `duplicate` | Same merchant and number as an earlier receipt | block the later one |
| `duplicate` | Same merchant, date and total, and one has no number | warn the later one |

Totals: blocked receipts go to `onHold` and count in nothing else. `reimburse = claimed - deducted`.

### 2. Data and API (`api`)

Tables: `sandboxes`, `trips`, `receipts`, `events`.

| Route | Who | Does |
|---|---|---|
| `GET /api/state` | anyone | Creates the sandbox if needed; returns role, trips and samples |
| `POST /api/role` | anyone | Switches between employee and approver |
| `POST /api/trips/:id/receipts` | employee | Adds a sample, or an uploaded image when live reading is on |
| `PATCH /api/receipts/:id` | employee | Corrects or confirms fields |
| `DELETE /api/receipts/:id` | employee | Removes a receipt |
| `POST /api/trips/:id/submit` | employee | Draft or returned to submitted; refused with blocked receipts |
| `POST /api/trips/:id/decision` | approver | Approves, or returns with a required note |
| `POST /api/reset` | anyone | Starts the sandbox again |

### 3. Receipt reading (`api`)

`ReceiptReader.read(image) → { reading, trace }`. Two readers: `recorded` (default) and `claude`. The Claude reader tries Haiku and rereads with Sonnet when the receipt is not legible or a key field is below 0.85.

### 4. Screens (`web`)

Trip, receipt review and approvals. Then a review pass for design, keyboard use, contrast and phone layout.

### 5. Browser test, README and publishing

One Playwright run of the full visit on desktop and phone sizes. A scan of files and history. Publishing waits for approval.

## Inputs most likely to break it

- Two people deciding on, or submitting, the same trip twice: the second request is refused, not applied twice.
- Editing a receipt after submitting: refused.
- Another visitor's receipt id: not found.
- A deduction larger than the receipt: capped at the receipt total.
- A total typed as `64`, `64.5` or `$64.00`: all accepted; negatives and text are not.
