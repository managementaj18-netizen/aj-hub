# S&A Notebook on iPhone (App Store) — steps for the owner (on your Mac)

Same steps as Kampot Juice Stall (`../ios-sort/README.md`), with these differences:
- Folder: `game/ios-notebook` · Bundle ID: `com.soramma.notebook` · App name: **S&A Notebook** · SKU: `sanotebook1`
- The app file is copied from `game/public/try-6d7b31c6ea/notes/` by `npm run web` (part of `npm run sync`). pdf.js files are copied as `.js`.
- No internet is used by the app (PDFs and notes stay on the device) → App Privacy = **Data Not Collected**.

```
cd game/ios-notebook
npm install
npm run sync
npm run open
```
In Xcode: App → Signing & Capabilities → Team = your name (Automatically manage signing ON). Product → Archive (Any iOS Device) → Distribute App → App Store Connect → Upload.
Icon: `store-icon-1024.png` (already in the Xcode project).
Submit only after S&A Doc Scan is approved (guideline 4.3: keep the two apps clearly different).
