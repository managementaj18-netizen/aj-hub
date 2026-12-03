# Kampot Juice Stall on iPhone (App Store) — steps for the owner (on your Mac)

Same steps as Fruit Catch (see `../ios-app/README.md`), with these differences:
- Folder: `game/ios-sort` · Bundle ID: `com.soramma.juicestall` · App name: **Kampot Juice Stall** · SKU: `juicestall1`
- The game file is copied from `game/public/try-6d7b31c6ea/sort/index.html` (or `game/public/sort/` once released) by `npm run web` (part of `npm run sync`).
- No internet is used by the app, so App Privacy = **Data Not Collected**.

```
cd game/ios-sort
npm install
npm run sync
npm run open
```
In Xcode: App → Signing & Capabilities → Team = your name (Automatically manage signing ON). Product → Archive (destination: Any iOS Device) → Distribute App → App Store Connect → Upload. Build number must be higher than any earlier upload of this app.

Texts, screenshots, age rating, privacy and review notes: `listing-apple.md` and `store/`.
Every time the game changes: `npm run sync`, bump the Build number, Archive and upload again.
