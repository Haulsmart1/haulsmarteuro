-- HaulSmart v2 freight exchange. Additive only.
-- Does not alter existing auth, users, live_loads, vehicles, invoices or enquiry schemas.
-- Apply with the migration owner on Supabase project tuksbevoylazhstmjpcf.
-- The app degrades to interactive demo state until these tables exist.

BEGIN;

CREATE TABLE IF NOT EXISTS public.hs_workspace_prefs (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL DEFAULT 'uk-eu' CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  distance_unit text NOT NULL DEFAULT 'km',
  currency text NOT NULL DEFAULT 'EUR',
  language text NOT NULL DEFAULT 'en',
  widgets jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  min_distance_miles numeric NOT NULL,
  min_distance_km numeric NOT NULL,
  enforce_mode text NOT NULL DEFAULT 'block' CHECK (enforce_mode IN ('block', 'flag')),
  rate_floors jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, region)
);

CREATE TABLE IF NOT EXISTS public.hs_freight_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  freight_type text NOT NULL DEFAULT 'FTL',
  origin_country text,
  origin_postcode text,
  origin_city text,
  dest_country text,
  dest_postcode text,
  dest_city text,
  stops jsonb NOT NULL DEFAULT '[]'::jsonb,
  loads jsonb NOT NULL DEFAULT '[]'::jsonb,
  vehicle_size text,
  body_type text,
  weight_kg numeric,
  distance_km numeric,
  price numeric,
  currency text,
  price_mode text DEFAULT 'haulage',
  payment_days integer DEFAULT 30,
  negotiable boolean NOT NULL DEFAULT true,
  allow_counter_offers boolean NOT NULL DEFAULT true,
  public_exchange boolean NOT NULL DEFAULT true,
  adr boolean NOT NULL DEFAULT false,
  dg jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open',
  watched boolean NOT NULL DEFAULT false,
  auto_reply text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_vehicle_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  vehicle_size text,
  body_type text,
  capacity numeric,
  space numeric,
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  available_from timestamptz,
  available_to timestamptz,
  loading_areas text[],
  unloading_areas text[],
  rate_per_distance numeric,
  currency text,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_counter_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid NOT NULL REFERENCES public.hs_freight_offers (id) ON DELETE CASCADE,
  carrier_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  price numeric NOT NULL,
  currency text NOT NULL,
  price_mode text NOT NULL DEFAULT 'haulage',
  proposed_load_from timestamptz,
  proposed_unload_to timestamptz,
  vehicle_note text,
  valid_until timestamptz,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'declined', 'countered', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid REFERENCES public.hs_freight_offers (id) ON DELETE SET NULL,
  counter_offer_id uuid REFERENCES public.hs_counter_offers (id) ON DELETE SET NULL,
  shipper_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  carrier_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  direction text NOT NULL DEFAULT 'sent',
  status text NOT NULL DEFAULT 'confirmed',
  price numeric,
  currency text,
  milestones jsonb NOT NULL DEFAULT '[]'::jsonb,
  documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  local_tz text,
  user_tz text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_transports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.hs_orders (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  scope text NOT NULL DEFAULT 'assigned',
  vehicle_reg text,
  driver text,
  reference text,
  eta timestamptz,
  next_operation text,
  delay_min integer DEFAULT 0,
  hos_remaining_min integer,
  lat numeric,
  lon numeric
);

CREATE TABLE IF NOT EXISTS public.hs_contractors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  name text NOT NULL,
  rating numeric,
  tenure_months integer,
  certificates text[],
  tags text[],
  preferred boolean NOT NULL DEFAULT false,
  suspended boolean NOT NULL DEFAULT false,
  trust_score integer,
  payment_score integer
);

CREATE TABLE IF NOT EXISTS public.hs_fixed_lanes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  origin text,
  destination text,
  auto_accept boolean NOT NULL DEFAULT false,
  max_price numeric,
  currency text
);

CREATE TABLE IF NOT EXISTS public.hs_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid REFERENCES public.hs_freight_offers (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.hs_threads (id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'user',
  body text NOT NULL,
  language text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_compliance_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  kind text,
  extracted jsonb NOT NULL DEFAULT '{}'::jsonb,
  expiry date,
  valid boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hs_freight_offers_region_status ON public.hs_freight_offers (region, status, created_at DESC);
CREATE INDEX IF NOT EXISTS hs_counter_offers_load ON public.hs_counter_offers (load_id, status);

ALTER TABLE public.hs_workspace_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_freight_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_saved_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_vehicle_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_counter_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_transports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_contractors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_fixed_lanes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_compliance_docs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hs_prefs_own ON public.hs_workspace_prefs;
CREATE POLICY hs_prefs_own ON public.hs_workspace_prefs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS hs_settings_own ON public.hs_exchange_settings;
CREATE POLICY hs_settings_own ON public.hs_exchange_settings FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_offers_read ON public.hs_freight_offers;
CREATE POLICY hs_offers_read ON public.hs_freight_offers FOR SELECT USING (public_exchange = true OR auth.uid() = owner_id);
DROP POLICY IF EXISTS hs_offers_write ON public.hs_freight_offers;
CREATE POLICY hs_offers_write ON public.hs_freight_offers FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_searches_own ON public.hs_saved_searches;
CREATE POLICY hs_searches_own ON public.hs_saved_searches FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_vehicles_read ON public.hs_vehicle_offers;
CREATE POLICY hs_vehicles_read ON public.hs_vehicle_offers FOR SELECT USING (archived = false OR auth.uid() = owner_id);
DROP POLICY IF EXISTS hs_vehicles_write ON public.hs_vehicle_offers;
CREATE POLICY hs_vehicles_write ON public.hs_vehicle_offers FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_counters_party ON public.hs_counter_offers;
CREATE POLICY hs_counters_party ON public.hs_counter_offers FOR SELECT USING (
  auth.uid() = carrier_id OR EXISTS (SELECT 1 FROM public.hs_freight_offers o WHERE o.id = load_id AND o.owner_id = auth.uid())
);
DROP POLICY IF EXISTS hs_counters_insert ON public.hs_counter_offers;
CREATE POLICY hs_counters_insert ON public.hs_counter_offers FOR INSERT WITH CHECK (auth.uid() = carrier_id);

DROP POLICY IF EXISTS hs_orders_party ON public.hs_orders;
CREATE POLICY hs_orders_party ON public.hs_orders FOR SELECT USING (auth.uid() = shipper_id OR auth.uid() = carrier_id);

DROP POLICY IF EXISTS hs_transports_read ON public.hs_transports;
CREATE POLICY hs_transports_read ON public.hs_transports FOR SELECT USING (true);

DROP POLICY IF EXISTS hs_contractors_own ON public.hs_contractors;
CREATE POLICY hs_contractors_own ON public.hs_contractors FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_lanes_own ON public.hs_fixed_lanes;
CREATE POLICY hs_lanes_own ON public.hs_fixed_lanes FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS hs_threads_read ON public.hs_threads;
CREATE POLICY hs_threads_read ON public.hs_threads FOR SELECT USING (true);
DROP POLICY IF EXISTS hs_messages_read ON public.hs_messages;
CREATE POLICY hs_messages_read ON public.hs_messages FOR SELECT USING (true);

DROP POLICY IF EXISTS hs_docs_own ON public.hs_compliance_docs;
CREATE POLICY hs_docs_own ON public.hs_compliance_docs FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

COMMIT;
