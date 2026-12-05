# S&A Notebook on iPhone (App Store) — steps for the owner (on your Mac)

Same steps as Kampot Juice Stall (`../ios-sort/README.md`), with these differences:
- Folder: `game/ios-notebook` · Bundle ID: `com.soramma.notebook` · App name: **S&A Notebook** · SKU: `sanotebook1`
- The app file is copied from `game/public/try-6d7b31c6ea/notes/` by `npm run web` (part of `npm run sync`). pdf.js files are copied as `.js`.
- Optional account + sync: the app calls `https://play.soramma.app/api/nb` (Cloudflare Pages Function `game/functions/api/nb/`, tables `nb_*` in the existing D1 `DB` of project **game**, nothing new to set up). Without an account nothing is sent.
- App Privacy (App Store Connect) must say **Data Collected**: *Contact Info → Email Address / Phone Number* and *User Content → Other User Content* (PDFs and notes), all **linked to the user**, purpose **App Functionality**, **not used for tracking**.
- Apple 5.1.1(v): account deletion is in the app (Settings → Account → Delete account). Login is optional (the app is fully usable without it). No third-party login, so Sign in with Apple is not required.
- Review notes must contain a demo account (create one in the app after the server is live) — see `listing-apple.md`.
- Privacy policy: https://play.soramma.app/privacy/ (section "S&A Notebook").
- Tests: `node game/tests/nb_test.mjs` (server), `node game/tests/nb_sync_e2e.js` (two devices, needs Playwright).

```
cd game/ios-notebook
npm install
npm run sync
npm run open
```
In Xcode: App → Signing & Capabilities → Team = your name (Automatically manage signing ON). Product → Archive (Any iOS Device) → Distribute App → App Store Connect → Upload.
Icon: `store-icon-1024.png` (already in the Xcode project).
Submit only after S&A Doc Scan is approved (guideline 4.3: keep the two apps clearly different).

## Pro (one-time purchase, US$4.99) — extra steps
- Free: up to 3 books. Pro unlocks unlimited books, sync/account, attaching scans, backup/restore. Only inside the iPhone app (the website stays free).
- App Store Connect → S&A Notebook → In-App Purchases → create **Non-Consumable**, Product ID `notebook_pro`, price US$4.99, localization + review screenshot (the Pro screen). Needs **Paid Apps Agreement = Active**.
- RevenueCat: add an iOS app for `com.soramma.notebook`, product `notebook_pro`, entitlement **`pro`**, offering `default` with that product. Put the app's *public SDK key* (starts with `appl_`) into `iap-config.json` (`revenueCatPublicKey`). It is public: safe to commit.
- Build: `npm install` → `npm run sync` → `npm run open` → Archive.
- Submit the IAP together with the first app version.
