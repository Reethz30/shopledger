# ShopLedger Evidence Pack

This pack records the eight project stages and reviewable evidence for the invoice alignment and repository hardening work. It contains no customer records or credentials.

## Lifecycle stages

| Stage | Evidence |
| --- | --- |
| Understand | Repository inventory and checkout/invoice trace; see `AGENTS.md` and the architecture diagram. |
| Define | Acceptance: invoice subtotal, HSN GST, discount, and total match checkout; hardening changes preserve the local JSON data. |
| Plan | Characterization-first invoice tests; checksum capture; isolated temporary copy for reproduction. |
| Build | Invoice uses `pricing.computeTotals()`; input, stock, ledger, storage, binding, and browser-output protections were added. |
| Test | `npm test`: built-in Node test suite, including four historical order fixtures and in-memory route tests. |
| Review | Confirmed `data/db.json` and `node_modules` are ignored; checked source syntax and the changed data-file hashes. |
| Publish | Prepared a local Git commit; GitHub repository visibility is private until public sharing is explicitly approved. |
| Automate | `npm test` runs `node --test`; API route tests use in-memory storage and ephemeral localhost servers. |

## Model record

This work was performed in Codex with GPT-6, as identified by the session. The exact serving build is not exposed in the project workspace. No other model calls or subagents were used.

## Changes covered

- Invoice figures now come from `pricing.computeTotals()`, so HSN rates, coupon caps, discount-before-tax allocation, and totals share checkout logic.
- Order and preview endpoints reject malformed quantities, invalid modes/statuses, unknown customer IDs, and oversized JSON requests.
- Inventory checks aggregate duplicate lines, allow the exact available quantity, and cancellation restores deducted stock.
- Khata settlement amounts are validated and normalized to paise.
- Browser-rendered API strings are HTML-escaped; the app binds to localhost by default; admin export uses a configured bearer key.
- Shop name, address, phone, GSTIN, and state identity are environment settings with demo-safe defaults.
- JSON persistence writes a temporary file and renames it into place to avoid exposing a partially written database file.

## Verification

Run from the repository root:

```text
npm test
```

The suite uses `node:test`, `node:assert`, in-memory fixtures, and ephemeral localhost servers with the storage adapter replaced in memory. It does not read or write `data/db.json`.

The project was also copied to a temporary directory without `node_modules`; the invoice mismatch was reproduced there before the fix and verified for orders #1001, #1002, #1004, and #1008 after the fix. The temporary server was stopped after verification.

## Data integrity note

`data/db.json` is ignored and excluded from this repository. Its checksum changed during the earlier run of the app, when orders #1009 and #1010 appeared; the source of those writes could not be established. The file was preserved rather than overwritten. Use `data/db.example.json` to initialize a clean local database.

## Known operational limit

The JSON store is intended for one local application process. Atomic replacement prevents partial-file writes, but this store is not a multi-process database and does not provide transactions or concurrent-writer coordination.
