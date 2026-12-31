# BusLens mobile app

This branch is an isolated Capacitor workspace. It does not change the live GitHub Pages website or the Version-6 branch.

## Current setup

- `package.json` contains Capacitor core, CLI, Android and iOS dependencies.
- `capacitor.config.json` uses the local `www/` web bundle.
- `scripts/copy-web.mjs` copies the existing BusLens HTML, JavaScript modules and assets into `www/`.
- Supabase remains the existing backend. Never put service-role keys or server secrets in client code.

## Build on a computer

Install a supported Node.js LTS release, then run:

```sh
npm install
npm run build:web
npx cap add android
npx cap add ios
npx cap sync
```

Run `npx cap add android` and `npx cap add ios` only once each. After web changes, run `npm run cap:sync`.

Android builds require Android Studio and the Android SDK. iOS builds require macOS and Xcode. A phone-only GitHub edit cannot compile the native app by itself.

## Release checks

Test search, authentication, saved journeys, external links, responsive layout, operator/admin permissions and offline/error states on real devices. Demo journeys must remain labelled as samples and not bookable. Do not merge this branch into the live website branch without review and explicit approval. Store publication and developer-account requirements are separate from development.
