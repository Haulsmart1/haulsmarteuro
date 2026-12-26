# HaulSmart mobile apps

Native iOS and Android wrappers for the HaulSmart freight exchange. The apps load the live web workspace and add camera, GPS, push scaffolding, safe-area handling and deep links. They do **not** submit to the Apple App Store or Google Play.

## Bundle IDs

| Platform | Identifier |
| --- | --- |
| iOS / Android | `com.silverlady.haulsmart` |
| URL scheme | `haulsmart://exchange/...` |
| Production start URL | `https://www.haulsmart-europe.com/exchange/` |

No earlier bundle or application ID was present in this repository, so this ID is the single HaulSmart mobile identifier.

## Start URL

The Capacitor shell reads, in order:

1. `CAPACITOR_SERVER_URL`
2. `HAULSMART_MOBILE_URL`
3. `https://www.haulsmart-europe.com/exchange/`

Local device / emulator examples:

```bash
# Android emulator talking to Next.js on the host
CAPACITOR_SERVER_URL=http://10.0.2.2:3000/exchange/ npm --prefix mobile run sync

# iOS simulator
CAPACITOR_SERVER_URL=http://localhost:3000/exchange/ npm --prefix mobile run sync
```

If the hosted exchange cannot be reached, the native WebView falls back to the offline shell in `mobile/www/index.html`.

## Local setup

```bash
npm ci
npm --prefix mobile ci
npm --prefix mobile run assets
npx --prefix mobile cap add android   # first clone only, if android/ is missing
npx --prefix mobile cap add ios       # first clone only, if ios/ is missing
npm --prefix mobile run sync
```

Android debug APK (unsigned / debug keystore):

```bash
cd mobile/android
./gradlew assembleDebug bundleRelease
```

iOS simulator build (macOS + Xcode):

```bash
cd mobile/ios/App
xcodebuild -scheme App -sdk iphonesimulator -configuration Debug -destination 'platform=iOS Simulator,name=iPhone 16' build
```

## Permissions

iOS `Info.plist`:

- `NSCameraUsageDescription` — scan CMR/POD and compliance documents
- `NSPhotoLibraryUsageDescription` / `NSPhotoLibraryAddUsageDescription` — attach saved certificates and delivery notes
- `NSLocationWhenInUseUsageDescription` — live driver GPS pings
- `NSUserNotificationsUsageDescription` is not a system key; notification permission is requested at runtime. `UIBackgroundModes` includes `remote-notification`.

Android `AndroidManifest.xml`:

- `CAMERA`, `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE`
- `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`
- `POST_NOTIFICATIONS`
- `INTERNET`

## Deep links

- Custom scheme: `haulsmart://exchange/tracking/?region=us`
- Android intent filters also accept `https://www.haulsmart-europe.com/exchange/`
- iOS URL scheme: `haulsmart`

## CI

Free GitHub Actions workflows:

- `.github/workflows/mobile-android.yml` builds unsigned debug APK and release AAB artifacts. If `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` are present, the release bundle is signed.
- `.github/workflows/mobile-ios.yml` builds the iOS simulator app on `macos-latest`. TestFlight upload runs only when `APP_STORE_CONNECT_API_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY` and `IOS_DIST_CERT_P12_BASE64` are all configured.

These workflows never publish to the stores on their own.

## Optional signing secrets

Android:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

iOS / TestFlight (optional, unused unless you add them later):

- `APP_STORE_CONNECT_API_KEY_ID`
- `APP_STORE_CONNECT_ISSUER_ID`
- `APP_STORE_CONNECT_API_KEY`
- `IOS_DIST_CERT_P12_BASE64`
- `IOS_DIST_CERT_PASSWORD`
- `IOS_PROVISIONING_PROFILE_BASE64`

Push delivery still needs Firebase / APNs credentials in a later release. Token registration is already available at `POST /api/exchange/push-register/`.

## SQL

Apply `docs/sql/haulsmart_v2_mobile.sql` after `docs/sql/haulsmart_v2_exchange.sql` to persist driver pings and push tokens. Until then the API keeps demo in-memory state.
