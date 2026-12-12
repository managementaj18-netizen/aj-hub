# SAV Fishing community service (Cloudflare Pages + D1)

Backend for the SAV Fishing iPhone app (`game/ios-fishing`): accounts, community posts with a small photo, map spots (location rounded to ~1 km), likes, report / block / delete, account deletion, terms page, moderation page.

## Cloudflare setup (same as Laundry Pro, ~10 minutes)
1. Workers & Pages → D1 → **Create database** `soramma-fishing-db`.
2. Workers & Pages → **Create** → Pages → connect this repo. Project name `fishing`, **root directory `fishing`**, build output `public`, no build command.
3. Pages project → Settings → **Bindings → D1** → variable name `DB` → `soramma-fishing-db`. Redeploy.
4. Settings → **Variables and secrets** → add Secret `ADMIN_KEY` = a long random password (20+ characters). Never share it in chat. Redeploy.
5. Custom domain **`fishing.soramma.app`** (the app talks to this address).
6. Test: open `https://fishing.soramma.app/api/ping` → `{"ok":1,...}`.

## Moderation (Apple requires reports to be handled within 24 hours)
- Open `https://fishing.soramma.app/admin/` → type the ADMIN_KEY → **Load reports** → Hide post / Ban user.
- A post is hidden automatically after 3 different people report it.
- Check this page at least once a day. Reports are sent to nobody automatically.

## Notes
- Photos are stored in D1 (resized to ≤ ~380 KB by the app). Fine for thousands of posts; move to R2 later if it grows.
- Map tiles come from OpenStreetMap (light use). If the app becomes popular, switch to a paid tile service: set `window.SF_TILES` in `game/ios-fishing/www/index.html`.
- Video uploads are not supported (only YouTube links in the Videos tab).
