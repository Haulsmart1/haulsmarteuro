-- HaulSmart v2 mobile / driver tracking. Additive only.
-- Does not alter existing auth, users, live_loads, vehicles, invoices or enquiry schemas.
-- Apply after docs/sql/haulsmart_v2_exchange.sql.

BEGIN;

ALTER TABLE public.hs_transports ADD COLUMN IF NOT EXISTS status text;
ALTER TABLE public.hs_transports ADD COLUMN IF NOT EXISTS last_ping_at timestamptz;
ALTER TABLE public.hs_transports ADD COLUMN IF NOT EXISTS accuracy_m numeric;
ALTER TABLE public.hs_orders ADD COLUMN IF NOT EXISTS driver_status text;

CREATE TABLE IF NOT EXISTS public.hs_driver_pings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transport_id uuid REFERENCES public.hs_transports (id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.hs_orders (id) ON DELETE SET NULL,
  driver_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  lat numeric NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lon numeric NOT NULL CHECK (lon >= -180 AND lon <= 180),
  accuracy_m numeric,
  heading numeric,
  speed_mps numeric,
  status text,
  eta timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  token text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  region text CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  prefs jsonb NOT NULL DEFAULT '{"matchingLoads":true,"counterOffers":true,"acceptedOffers":true,"deliveryAlerts":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (token)
);

CREATE INDEX IF NOT EXISTS hs_driver_pings_transport_time ON public.hs_driver_pings (transport_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS hs_push_tokens_user ON public.hs_push_tokens (user_id, platform);

ALTER TABLE public.hs_driver_pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hs_driver_pings_read ON public.hs_driver_pings;
CREATE POLICY hs_driver_pings_read ON public.hs_driver_pings FOR SELECT USING (true);
DROP POLICY IF EXISTS hs_driver_pings_insert ON public.hs_driver_pings;
CREATE POLICY hs_driver_pings_insert ON public.hs_driver_pings FOR INSERT WITH CHECK (auth.uid() = driver_id OR driver_id IS NULL);

DROP POLICY IF EXISTS hs_push_tokens_own ON public.hs_push_tokens;
CREATE POLICY hs_push_tokens_own ON public.hs_push_tokens FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

COMMIT;
