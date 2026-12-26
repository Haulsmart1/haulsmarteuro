-- HaulSmart v4 fleet, ePOD, TMS API and accounting.
-- Additive only. Does not alter Square billing tables, enquiry schemas, or existing auth.
-- Apply after docs/sql/haulsmart_v2_exchange.sql, haulsmart_v2_mobile.sql and haulsmart_v2_fuel_green_rates.sql.
-- The app stays on in-memory / local demo state until these tables exist, so Vercel previews never break.

BEGIN;

CREATE TABLE IF NOT EXISTS public.hs_fleet_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  registration text NOT NULL,
  body_type text,
  vehicle_size text,
  propulsion text NOT NULL DEFAULT 'diesel',
  active boolean NOT NULL DEFAULT true,
  telematics boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, registration)
);

CREATE TABLE IF NOT EXISTS public.hs_fleet_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  full_name text NOT NULL,
  phone text,
  email text,
  licence_type text,
  licence_number text,
  adr_classes text[] NOT NULL DEFAULT '{}',
  adr_class_1 boolean NOT NULL DEFAULT false,
  adr_class_7 boolean NOT NULL DEFAULT false,
  operator_licence boolean NOT NULL DEFAULT false,
  international_licence boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_vehicle_driver_links (
  vehicle_id uuid NOT NULL REFERENCES public.hs_fleet_vehicles (id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.hs_fleet_drivers (id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (vehicle_id, driver_id)
);

CREATE TABLE IF NOT EXISTS public.hs_job_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  order_id uuid,
  load_id text,
  vehicle_id uuid REFERENCES public.hs_fleet_vehicles (id) ON DELETE SET NULL,
  driver_id uuid REFERENCES public.hs_fleet_drivers (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'assigned',
  assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_epods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  order_id text,
  load_id text,
  recipient_name text NOT NULL,
  signature_data_url text,
  signature_ref text,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  discrepancy boolean NOT NULL DEFAULT false,
  discrepancy_note text,
  lat numeric,
  lon numeric,
  gps_available boolean NOT NULL DEFAULT false,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  last_used_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.hs_webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  url text NOT NULL,
  description text,
  events text[] NOT NULL DEFAULT '{}',
  secret text NOT NULL,
  connector text NOT NULL DEFAULT 'generic',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  endpoint_id uuid REFERENCES public.hs_webhook_endpoints (id) ON DELETE CASCADE,
  event_type text NOT NULL,
  status integer,
  ok boolean NOT NULL DEFAULT false,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_invoices (
  id text PRIMARY KEY,
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  order_id text,
  load_id text,
  epod_id uuid REFERENCES public.hs_epods (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  currency text,
  status text NOT NULL DEFAULT 'draft',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  sync_status text NOT NULL DEFAULT 'pending',
  sync_target text,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hs_fleet_vehicles_owner ON public.hs_fleet_vehicles (owner_id, region);
CREATE INDEX IF NOT EXISTS hs_fleet_drivers_owner ON public.hs_fleet_drivers (owner_id, region);
CREATE INDEX IF NOT EXISTS hs_api_keys_owner ON public.hs_api_keys (owner_id, prefix);
CREATE INDEX IF NOT EXISTS hs_invoices_owner ON public.hs_invoices (owner_id, created_at DESC);

ALTER TABLE public.hs_fleet_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_fleet_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_vehicle_driver_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_job_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_epods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hs_fleet_vehicles_own ON public.hs_fleet_vehicles;
CREATE POLICY hs_fleet_vehicles_own ON public.hs_fleet_vehicles FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_fleet_drivers_own ON public.hs_fleet_drivers;
CREATE POLICY hs_fleet_drivers_own ON public.hs_fleet_drivers FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_vehicle_driver_links_own ON public.hs_vehicle_driver_links;
CREATE POLICY hs_vehicle_driver_links_own ON public.hs_vehicle_driver_links FOR ALL USING (
  EXISTS (SELECT 1 FROM public.hs_fleet_vehicles v WHERE v.id = vehicle_id AND v.owner_id = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.hs_fleet_vehicles v WHERE v.id = vehicle_id AND v.owner_id = auth.uid())
);

DROP POLICY IF EXISTS hs_job_assignments_own ON public.hs_job_assignments;
CREATE POLICY hs_job_assignments_own ON public.hs_job_assignments FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_epods_own ON public.hs_epods;
CREATE POLICY hs_epods_own ON public.hs_epods FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_api_keys_own ON public.hs_api_keys;
CREATE POLICY hs_api_keys_own ON public.hs_api_keys FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_webhooks_own ON public.hs_webhook_endpoints;
CREATE POLICY hs_webhooks_own ON public.hs_webhook_endpoints FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_webhook_deliveries_own ON public.hs_webhook_deliveries;
CREATE POLICY hs_webhook_deliveries_own ON public.hs_webhook_deliveries FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_invoices_own ON public.hs_invoices;
CREATE POLICY hs_invoices_own ON public.hs_invoices FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

COMMIT;
