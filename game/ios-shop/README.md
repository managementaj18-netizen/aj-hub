# Soramma Shop on iPhone (App Store) — steps for the owner (on your Mac)

Same steps as S&A Notebook (`../ios-notebook/README.md`), with these differences:
- Folder: `game/ios-shop` · Bundle ID: `com.soramma.shop` · App name: **Soramma Shop** · SKU: `sorammashop1`
- The app files come from `shop/public/` (`npm run web`, part of `npm run sync`). Inside the app the data service is `https://shop.soramma.app` (`window.SORAMMA_API`). `window.SA_IOS=true` hides trial / payment wording.
- Needs the **Cloudflare deploy of `soramma-shop`** first (CORS + `DELETE /api/account` are in `shop/functions/api/[[path]].js`).
- Price: PAID app, one-time US$9.99 (set Cambodia lower if you want). No In-App Purchase for version 1.0.
- Basic version limits: 1 account, 2 devices (server `src="ios"` users), reports limited to the last 7 days (`limited()` in `shop/public/app.js`). Later a Premium In-App Purchase can set `window.SA_PREMIUM=true` to lift the limits (staff accounts, branches, Excel export, full history). Anything in the basic version can NOT be removed later.
- App-Store sign-ups (`x-app: ios`) skip the invitation code and never expire.
- Apple 5.1.1(v): account deletion is in the app (menu → "Delete my account"; not shown to the ADMIN owner).
- Review notes need a **demo account** (create a normal user, NOT the admin; set its trial to unlimited in Settings).
- App Privacy: Data Collected → Contact Info (Name, Phone Number) + User Content (products, sales, customers) linked to the user, purpose App Functionality, no tracking.

```
cd game/ios-shop
npm install
npm run sync
npm run open
```
Xcode: App → Signing & Capabilities → Team = your name. Product → Archive → Distribute → App Store Connect.
Icon: `store-icon-1024.png` (already in the Xcode project).
Submit only after S&A Doc Scan and S&A Notebook are approved (guideline 4.3).
