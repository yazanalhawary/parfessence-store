# PARFESSENCE mobile builds

This repository uses Capacitor to package the existing React/Vite storefront for Android and iOS.

## App identity

- Display name: PARFESSENCE
- Application ID / Bundle ID: `com.parfessence.store`
- Web output: `dist`

## Local setup

1. Install Node.js 22 and dependencies: `npm install`.
2. Configure the public Supabase build variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Build the storefront: `npm run build`.
4. Generate native projects once:
   - Android: `npx cap add android`
   - iOS (macOS with Xcode): `npx cap add ios`
5. Sync web assets and plugins: `npx cap sync`.
6. Open the native IDE:
   - Android: `npm run cap:android`
   - iOS: `npm run cap:ios`

## CI artifacts

The Mobile Builds workflow creates:
- Android: a debug APK for device testing.
- iOS: a simulator app bundle and an unsigned device archive.

These are development artifacts, not store-ready releases. Installing on a physical iPhone or publishing to the App Store requires Apple signing certificates and provisioning profiles. Publishing Android to Google Play requires a signed release AAB and a protected upload key.

## GitHub Actions secrets

Add the two Supabase public build values as repository Actions secrets with the exact names above. The publishable/anon key is intended for client applications; never put a Supabase service-role key in a mobile app or build secret.

## Before store release

- Create final Android adaptive and iOS app icons.
- Create branded launch/splash assets.
- Configure Apple signing and App Store Connect distribution.
- Configure Android release signing and generate an AAB.
- Test login, cart, WhatsApp checkout, deep links, safe areas, and offline/error states on real devices.
