# Square prepaid billing setup

HaulSmart board access is prepaid. Configure Square on the Vercel project that serves `https://www.haulsmart-europe.com`. Never commit live tokens.

## Legal entity

- **Silver Lady Holdings Limited**
- UK VAT **GB 495 6396 30**
- Accounts contact: `accounts@silverlady.group`

UK accounts are charged the published GBP price plus 20% UK VAT. Other regions see GBP checkout totals with display equivalents in EUR, USD and AUD.

## Vercel environment variables

Set these for Production (and Preview if you are testing Square sandbox):

| Variable | Required | Purpose |
| --- | --- | --- |
| `SQUARE_ACCESS_TOKEN` | Yes | Square API access token. Server-only. |
| `SQUARE_ENVIRONMENT` | Yes | `production` or `sandbox`. |
| `SQUARE_LOCATION_ID` | Yes | Square location that owns checkout. |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Yes | Signature key from the Square webhook subscription. |
| `SQUARE_WEBHOOK_NOTIFICATION_URL` | Optional | Must match the webhook URL registered in Square. Defaults to `https://www.haulsmart-europe.com/api/webhooks/square`. |

If the access token, environment or location ID is missing, the app stays up: `GET /api/billing/status` returns `billing_configured: false`, checkout returns 503, and builds/tests do not crash.

## Square webhook endpoint

In the Square Developer Console, create a webhook subscription for payment events (`payment.created`, `payment.updated`) pointing at:

```
https://www.haulsmart-europe.com/api/webhooks/square
```

Copy the subscription signature key into `SQUARE_WEBHOOK_SIGNATURE_KEY`. If Square stores the URL with a trailing slash, set `SQUARE_WEBHOOK_NOTIFICATION_URL` to that exact value so HMAC verification matches.

The handler verifies `x-square-hmacsha256-signature` with HMAC-SHA256 over `notification URL + raw body` and a constant-time compare. Completed payments are applied once: onboarding unlock, carrier `paid_until` extension, or forwarder `load_credits`. Replayed webhooks do not double-credit.

## Database

Apply `docs/sql/haulsmart_v2_square_billing.sql` with the migration owner. The script is additive (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) and enables RLS. It also creates `hs_deduct_forwarder_load_credit` so posting a load can deduct one credit atomically.

Until a persistent billing database URL is wired, local and CI use the in-memory billing store. That is enough for tests and for `billing_configured: false` deployments.

## Pricing collected in advance

1. One-off onboarding and verification: **£60** ex VAT (**£72** inc. UK VAT).
2. Carriers: monthly per vehicle, tiered by fleet size, +50% per extra region or **£49** Global Pass. Driver app included.
3. Forwarders: prepaid load packs (10 / 25 / 100 / 500). Posting a load deducts one credit.

Unpaid accounts receive HTTP **402** with `ONBOARDING_REQUIRED`, `REGION_SUBSCRIPTION_REQUIRED` or `INSUFFICIENT_LOAD_CREDITS` on board, search, bid and post routes.
