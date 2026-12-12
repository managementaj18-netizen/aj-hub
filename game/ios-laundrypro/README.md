# Soramma Laundry on iPhone (App Store) — steps for the owner (on your Mac)

Same steps as Soramma Shop (`../ios-shop/README.md`), with these differences:
- Folder: `game/ios-laundrypro` · Bundle ID: `com.soramma.laundry` · App name: **Soramma Laundry** · SKU: `sorammalaundry1`
- The app files come from `laundrypro/public/` (`npm run web`, part of `npm run sync`). Inside the app the data service is `https://laundrypro.soramma.app` (`window.SORAMMA_API`). `window.SA_IOS=true` hides trial / payment wording; App-Store sign-ups (`x-app: ios`) never expire and can sign up even when web sign-ups are closed.
- Needs the **Cloudflare deploy of `laundrypro`** first (CORS, `DELETE /api/account`, privacy page `/privacy/` are in this repo).
- Price: PAID app, one-time US$9.99. No In-App Purchase.
- Apple 5.1.1(v): account deletion is in the app (menu → "Delete my account"; owners only, not shown to the platform admin).
- Location (staff "duty" mode and attach-position-to-order) → `NSLocationWhenInUseUsageDescription` is in Info.plist. No camera, no photos.
- Review notes need a **demo account** (create a normal owner account in the app, NOT the platform admin).
- App Privacy: Data Collected → Contact Info (Name, Phone Number), Precise Location (staff duty, App Functionality), User Content (orders, customers) — linked to the user, App Functionality only, no tracking.

```
cd game/ios-laundrypro
npm install
npm run sync
npm run open
```
Xcode: App → Signing & Capabilities → Team = "soreath sam". Version 1.0 / Build 1. Product → Archive → Distribute → App Store Connect.
Icon: `store-icon-1024.png` (already in the Xcode project).
