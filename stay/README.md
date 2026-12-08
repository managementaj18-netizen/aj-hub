# Soramma Stay (small hotel PMS + direct booking)

Phase 1 of replacing Nobeds for A&J Kampot Boutique. Same stack as `shop/` and `laundrypro/`: Cloudflare Pages + Functions + D1, no build step.
Every row carries a property id (`pid`) so it can be sold to other hotels later; for now `/setup` creates one property.

## What works now
- **Calendar** (rooms x days, 14-day view), click an empty cell to add a booking, click a bar to edit. Double booking is rejected on the server.
- **Today**: occupied / arrivals / departures / in-house, one-click confirm, check-in, check-out; balance due.
- **Book Direct page** `/book?h=<slug>`: availability + price per type, request goes in as `pending` (no payment taken, confirm from Today). Khmer / English.
- **Settings** (owner): property info, room types and prices, rooms, special nightly prices, staff logins.
- **iCal export** per room (secret link, no guest names) to give to Booking.com / Agoda / Airbnb "import calendar".
- Rooms preset for A&J Kampot (17 rooms): Superior Room 8, Superior Room with Balcony 3, Twin A 2, Twin B 2, Family Suite 2. Room names (SR1, SB1...) are placeholders, rename in Settings.

## Not built yet (later phases)
- iCal **import** from OTAs (phase 2). Until then keep Nobeds as the channel manager and do not connect real OTA listings to this system.
- Real channel manager (OTA APIs) needs partner approval from each OTA (phase 3).
- Invoices, automated messages, payments, reports.

## Cloudflare setup
1. D1: the free plan allows only 10 databases. Tables are prefixed `stay_`, so Stay can share an existing database (bind it as `DB`) or use its own `soramma-stay-db`.
2. Pages project `soramma-stay`: root directory `stay`, build output `public`, no build command.
3. Settings -> Bindings -> D1 -> variable `DB`, then redeploy.
4. Custom domain, e.g. `stay.soramma.app`. Open it: first screen creates the owner account.

## Tests
`node --no-warnings tests/stay_api.test.mjs` (API, in-memory SQLite) and `tests/server_stay.mjs` + `tests/e2e_stay.js` (browser, Playwright).
