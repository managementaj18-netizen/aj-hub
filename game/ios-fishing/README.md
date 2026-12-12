# SAV Fishing (iPhone) — steps for the owner

Bundle ID `com.soramma.savfishing` · SKU `savfishing1` · App is FREE to download + subscription **US$2.99/month** (3 free measurements, then paywall).

## One-time setup before the paywall works
1. App Store Connect → Business: **Paid Apps Agreement** + bank + tax must be Active.
2. App → Subscriptions → create group "SAV Fishing Pro" → product ID `com.soramma.savfishing.monthly`, 1 month, US$2.99. No free-trial offer. Add localization + a review screenshot of the paywall.
3. revenuecat.com → in the same project add app **SAV Fishing** (Apple, bundle `com.soramma.savfishing`) + App Store Connect API key. Product `com.soramma.savfishing.monthly` → Entitlement **`pro`** → Offering "default" with a monthly package (current).
4. Copy the **Public SDK key** (`appl_...`, not secret) into `iap-config.json`, replacing the placeholder. Never paste secret keys in chat.

## Build (Mac)
```
cd ~/aj-hub && git checkout -f main && git pull
cd game/ios-fishing && npm install && npm run sync && npm run open
```
Xcode: Team "soreath sam", Version 1.0 / Build 1, Product → Archive → Distribute → App Store Connect. Icon: `store-icon-1024.png` (already in project). Listing text: `listing-apple.md`.

## Notes
- Size rules, seasons and closed seasons are in `www/index.html` (REGIONS, SEAS). They are indicative starter data: verify with the official fisheries sources before release.
- Privacy page: `game/public/fishing-privacy/` → https://play.soramma.app/fishing-privacy/ (live after merge + Cloudflare deploy).
- Not built yet: tide times, species recognition from photo, fishing map.
