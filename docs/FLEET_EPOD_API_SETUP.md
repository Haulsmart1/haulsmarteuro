# Fleet, ePOD, TMS API and accounting setup

This release adds carrier fleet management, driver assignment, dispatch milestones, ePOD, an open TMS API, and an open accounting API.

## Apply SQL (optional)

The app runs on local demo / in-memory state until the new tables exist. Vercel previews and existing exchange, billing and enquiry routes keep working without this migration.

1. Apply `docs/sql/haulsmart_v2_exchange.sql`, `haulsmart_v2_mobile.sql` and `haulsmart_v2_fuel_green_rates.sql` if they are not already on the project.
2. In the Supabase SQL editor, run `docs/sql/haulsmart_v4_fleet_epod_apis.sql`.
3. Confirm RLS is enabled on the new `hs_fleet_*`, `hs_epods`, `hs_api_keys`, `hs_webhook_*` and `hs_invoices` tables.

Do not change Square billing environment variables or webhook secrets for this release.

## Workspace

- **Fleet & Drivers**: add vehicles and drivers, set a primary driver, assign a vehicle + driver to an accepted job.
- **Driver Mode**: Assigned → En Route → Arrived Collection → Loaded → Arrived Delivery → POD Completed, with signature, photos, GPS fallback and UTC timestamp.
- **Integrations & API**: generate scoped keys, revoke keys, manage HMAC webhooks, connect TMS Wizard and Debbie Accounts.

## API authentication

Send `Authorization: Bearer hs_live_…` or `X-HaulSmart-Key`.

Scopes: `tms:read`, `tms:write`, `accounting:read`, `accounting:write`, `webhooks:manage`.

The raw key is shown once. Only a SHA-256 hash and prefix are stored.

## TMS endpoints

- `GET/POST /api/v1/tms/loads`
- `GET /api/v1/tms/fleet`
- `POST /api/v1/tms/assignments`
- `POST /api/v1/tms/milestones`
- `GET/POST /api/v1/tms/epod`

TMS Wizard: [https://tmswizard.cloud](https://tmswizard.cloud)

## Accounting endpoints

- `GET /api/v1/accounting/invoices` (`?format=csv` for CSV)
- `GET /api/v1/accounting/invoices/[id]`
- `POST /api/v1/accounting/invoices/[id]/sync` with `{ "target": "debbie" | "xero" | "quickbooks" | "sage" | "custom" }`

Invoice drafts are created when a job is POD'd off and itemise base haulage, regional fuel surcharge, extras, VAT/tax, ePOD reference and job reference.

Debbie Accounts: [https://www.debbieaccounts.com](https://www.debbieaccounts.com)

HaulSmart subscribers who also use Debbie Accounts receive an exclusive member discount, shown on `/billing` and Integrations.
