# ShopLedger

ShopLedger is a small Node.js/Express point-of-sale app for product billing, HSN-based GST, coupons, stock, customer Khata credit, settlements, printable invoices, and reports. Its browser UI is served from `public/`; API handlers are in `routes/`, and business logic lives in `lib/`.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

Create a local database from the empty example, then install and start the app:

```powershell
Copy-Item data/db.example.json data/db.json
npm ci
npm test
npm start
```

Open [http://localhost:3000](http://localhost:3000). The server binds to `127.0.0.1` by default. Set `PORT` to change the port. Set `ADMIN_KEY` to enable `GET /api/admin/export`; provide it in an `Authorization: Bearer <key>` header. Set `HOST` only when the app must listen on a different interface.

Shop invoice identity is supplied through `SHOP_NAME`, `SHOP_TAGLINE`, `SHOP_ADDRESS`, `SHOP_PHONE`, `SHOP_GSTIN`, and `SHOP_STATE_CODE`. The defaults are demo values; set real shop details in the environment rather than committing them.

On macOS or Linux, use `cp data/db.example.json data/db.json` for the first setup step.

## Tests

Run `npm test` to execute the built-in `node:test` suite. Tests use in-memory fixtures and do not access the local database.

## Data and architecture

`data/db.json` is the local mutable store and is intentionally ignored by Git. Back it up before local experiments; do not commit customer or shop transaction data. See [the architecture diagram](docs/architecture.svg) and [the evidence pack](docs/evidence/README.md).
