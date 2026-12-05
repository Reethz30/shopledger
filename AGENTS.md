# Repository Guidelines

## Project Structure & Module Organization

This is a small CommonJS Node.js/Express application. `server.js` initializes Express, serves the browser app, and mounts the routers. `routes/` contains API endpoints; `lib/` contains pricing, tax, coupon, order, inventory, ledger, storage, reporting, invoice, and date helpers. Shop settings and defaults live in `config.js`. The browser interface is under `public/` (`index.html`, `css/`, and `js/`). `data/db.json` is the JSON-backed application store; `docs/architecture.svg` diagrams the current architecture. Built-in Node tests live in `test/`.

## Build, Test, and Development Commands

- `npm install` installs dependencies declared in `package.json`.
- `npm start` runs the local server at port 3000 by default; set `PORT` to choose another port.
- `npm test` runs the built-in Node test suite; no build or lint scripts are configured.
- `ADMIN_KEY` enables the admin export endpoint. The server binds to `127.0.0.1` by default; set `HOST` only when you intentionally need another interface.

## Coding Style & Naming Conventions

Follow the existing JavaScript style: CommonJS `require`/exports, two-space indentation, semicolons, and single-quoted strings. Use camelCase for functions and variables, descriptive filenames such as `pricing.js`, and Express routers in `routes/`. Keep business logic in `lib/` and HTTP request/response handling in route modules. Preserve the app's existing rounding behavior for money and use the shared pricing and tax helpers rather than introducing another calculation path.

## Testing Guidelines

Tests use `node:test` and `node:assert`; add `*.test.js` files under `test/` and run `npm test`. Before proposing a change, inspect its route and library callers. For calculation or persistence changes, exercise representative cases (including coupon, GST slab, inventory, and Khata behavior) with in-memory fixtures or a disposable copy of `data/db.json`.

## Commit & Pull Request Guidelines

Git history is unavailable in this checkout, so no established commit-message convention could be confirmed. Use concise imperative subjects (for example, `Fix GST slab fallback`). Pull requests should explain user-visible changes, list manual or automated checks and their results, link related issues when applicable, and include screenshots for UI changes.

## Security & Data Handling

Do not commit real credentials, shop identifiers, or customer data. Set admin export access with `ADMIN_KEY` and invoice identity with the `SHOP_*` environment variables; never put them in source control or a URL. The app is local-only by default. Treat `data/db.json` as mutable application data: back it up before local experiments and avoid committing incidental changes.
