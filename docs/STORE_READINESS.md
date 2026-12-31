# HaulSmart store readiness

This branch prepares the iOS and Android apps for App Store and Google Play review. It does not submit to either store, upload TestFlight or Play builds, change live Square configuration, or apply migrations to production.

## Commercial model in the apps

The apps are free downloads and part of the HaulSmart package. Customers activate and pay on the website with Square. Inside the installed apps:

- An account that is not activated sees only: **This account is not active yet.**
- The same screen offers Sign in, Sign out and Delete account.
- There are no prices, purchase buttons, Square checkout, or wording that steers the customer to web checkout.
- `/billing` in the native shell shows the same inactive-account screen.
- `POST /api/billing/checkout` returns 403 `NATIVE_CHECKOUT_BLOCKED` when the request comes from the app.
- Posting a load in the app can still spend credits that were bought on the website.

The website keeps Square checkout, prices and `/billing`.

Native detection uses the Capacitor user-agent token `HaulSmartNative`, the `X-HaulSmart-Client: native` header, and the `hs_native_shell` cookie.

## Bundle IDs

| Platform | Identifier |
| --- | --- |
| iOS | `app.haulsmart.ios` (App Store Connect Apple ID 6844886335) |
| Android | `com.silverlady.haulsmart` |

## Reviewer login

App reviewers can sign in with a designated email and password. Create those users in Supabase Auth with a password, mark the billing account as onboarded, and give the credentials to App Review. Do not commit the password.

Customers can also request an email link and type the 6-digit email code in the app if the link opens in a browser.

## Migrations

Apply `supabase/migrations/202612310001_store_readiness.sql` with the migration owner on the intended preview or production database. Do not apply it from this agent run to production project `tuksbevoylazhstmjpcf`.

Set `HAULSMART_DATABASE_URL` on the preview so boards, billing recognition, GPS pings and push tokens persist.

## Secrets the owner must provide

- `HAULSMART_DATABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` for Auth user deletion
- `APPLE_TEAM_ID` for `apple-app-site-association`
- `ANDROID_APP_LINK_SHA256` for `assetlinks.json`
- Android upload keystore secrets for a signed Play bundle
- iOS distribution certificate, provisioning profile and App Store Connect API key for a later TestFlight upload
- Review account email and password
- APNs / Firebase credentials if push delivery is required for review

## Remaining steps before TestFlight / internal testing

1. Owner reviews and merges this PR.
2. Apply the migration on the preview database and set the env vars above.
3. Create reviewer accounts and confirm they can sign in with a password.
4. Confirm a website Square sandbox payment is recognised in the app.
5. Add Associated Domains and the Apple Team ID, then verify universal links.
6. Sign Android with the upload key and set the Play SHA-256 fingerprint.
7. Archive iOS with bundle id `app.haulsmart.ios` and upload to TestFlight only after owner approval.
8. Provide privacy policy, terms, account deletion URL and review notes in the store listings.
