# S&A Translate on iPhone/iPad (App Store) — steps for the owner (on your Mac)

**What is ready:** the Capacitor iPhone project (`ios/`), the web page packed inside it (`npm run web` makes `www/`), the microphone text in Info.plist, the app icon 1024 (already in Xcode), screenshots (`store/`: iPhone 6.9" 1320x2868 and iPad 13" 2064x2752), the App Store texts (`listing-apple.md`) and the privacy page (https://translate-3iv.pages.dev/privacy/ — live after the Cloudflare deploy).
**What I could NOT do (needs your Mac and your Apple account):** build in Xcode, run on iPhone, upload to Apple. If Xcode shows a red error, copy it to me and I will fix it.

## Part 1 — build and test
```
cd translate/ios-app
npm install
npm run sync
npm run open
```
Xcode: click **App** → target **App** → **Signing & Capabilities** → *Automatically manage signing* → **Team** = soreath sam. Bundle ID `com.soramma.translate`, Version 1.0, Build 1. Plug in your iPhone, press ▶ Run.
Check on the phone: type "Hello" English → Khmer → Translate works; 🔊 button; choose a PDF; swap ⇄; Khmer/English switch; airplane mode shows a clear message instead of freezing.

## Part 2 — App Store Connect
1. appstoreconnect.apple.com → My Apps → **+** → New App: iOS, name **S&A Translate**, language English, bundle ID `com.soramma.translate`, SKU `satranslate1`.
2. Copy the texts from `listing-apple.md` (subtitle, description, keywords, support URL, privacy URL).
3. Pricing: **Free**. App Privacy: answer as in `listing-apple.md`. Age rating: 4+ (no objectionable content).
4. Upload screenshots from `store/` (iPhone 6.9" and iPad 13").
5. In Xcode: Product → Archive → Distribute App → App Store Connect → Upload. Then in App Store Connect choose that build, paste the **App Review notes**, and Submit for Review.

## Before you submit — checks
- The Cloudflare deploy of `translate` is live (privacy page opens).
- Review notes: no login needed (already written).
- Your Apple Developer account is active (soreath sam / ABN 31 962 908 401).
- DSA "trader" declaration in App Store Connect (for EU) — answer as you did for the other apps.
