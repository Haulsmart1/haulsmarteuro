# HaulSmart mobile apps

Native iOS and Android wrappers for the HaulSmart freight exchange. The apps load the hosted workspace and add camera document capture, GPS pings, push registration, safe-area handling and deep links.

The apps are free downloads. Paid activation stays on the website. See `docs/STORE_READINESS.md`.

## Bundle IDs

| Platform | Identifier |
| --- | --- |
| iOS | `app.haulsmart.ios` |
| Android | `com.silverlady.haulsmart` |
| URL scheme | `haulsmart://exchange/...` |
| Production start URL | `https://www.haulsmart-europe.com/exchange/` |

## Start URL

The Capacitor shell reads, in order:

1. `CAPACITOR_SERVER_URL`
2. `HAULSMART_MOBILE_URL`
3. `https://www.haulsmart-europe.com/exchange/`

Cleartext HTTP is disabled. Point local testing at an HTTPS preview, or use the offline shell.

## Permissions

iOS uses camera, photo library, location-when-in-use and notifications. Android uses camera, location and notifications. Broad photo-library read permission is not requested; document capture uses the camera or system picker.

## CI

- `.github/workflows/mobile-android.yml` builds debug APK and release AAB artifacts targeting API 36. Release signing runs only when the Android keystore secrets are present.
- `.github/workflows/mobile-ios.yml` builds the iOS simulator app. TestFlight upload stays off unless the owner later supplies signing secrets and explicitly enables upload.

These workflows never publish to the stores on their own.
