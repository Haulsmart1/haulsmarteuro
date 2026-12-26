-- HaulSmart v2 regional fuel surcharge, green fleet rates, catalog and carrier qualifications.
-- Additive only. Does not alter existing auth, billing, enquiry or mobile schemas.
-- Apply after docs/sql/haulsmart_v2_exchange.sql and haulsmart_v2_square_billing.sql.

BEGIN;

ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS propulsion text;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS fuel_surcharge_amount numeric;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS fuel_surcharge_pct numeric;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS co2_saved_kg numeric;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS adr_class text;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS equipment text[];
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS base_rate numeric;
ALTER TABLE public.hs_freight_offers ADD COLUMN IF NOT EXISTS rate_inclusions jsonb;

ALTER TABLE public.hs_vehicle_offers ADD COLUMN IF NOT EXISTS propulsion text;
ALTER TABLE public.hs_vehicle_offers ADD COLUMN IF NOT EXISTS equipment text[];

ALTER TABLE public.hs_counter_offers ADD COLUMN IF NOT EXISTS rate_inclusions jsonb;
ALTER TABLE public.hs_counter_offers ADD COLUMN IF NOT EXISTS inclusions_note text;

ALTER TABLE public.hs_orders ADD COLUMN IF NOT EXISTS rate_inclusions jsonb;
ALTER TABLE public.hs_orders ADD COLUMN IF NOT EXISTS inclusions_summary text;

ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS operator_licence boolean NOT NULL DEFAULT false;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS international_operator_licence boolean NOT NULL DEFAULT false;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS adr_classes text[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS adr_class_1 boolean NOT NULL DEFAULT false;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS adr_class_7 boolean NOT NULL DEFAULT false;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS van_only boolean NOT NULL DEFAULT true;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS qualifications jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMIT;
