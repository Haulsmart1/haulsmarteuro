-- HaulSmart store-readiness schema. Additive and idempotent.
-- Apply with the migration owner. Do not run against production from CI.
-- Does not change Square prices, webhooks, or live checkout configuration.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Billing tables used by the website Square flow and recognised in the apps.
CREATE TABLE IF NOT EXISTS public.billing_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text,
  role text CHECK (role IS NULL OR role IN ('carrier', 'forwarder')),
  country text NOT NULL DEFAULT 'GB',
  uk_vat boolean NOT NULL DEFAULT true,
  onboarding_paid boolean NOT NULL DEFAULT false,
  vehicle_count integer NOT NULL DEFAULT 0 CHECK (vehicle_count >= 0),
  subscribed_regions text[] NOT NULL DEFAULT '{}'::text[],
  carrier_paid_until timestamptz,
  load_credits integer NOT NULL DEFAULT 0 CHECK (load_credits >= 0),
  qualifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS qualifications jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.billing_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('onboarding', 'carrier_subscription', 'forwarder_credits')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  reference_id text NOT NULL UNIQUE,
  idempotency_key text NOT NULL,
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL DEFAULT 'GBP',
  ex_vat_gbp numeric NOT NULL,
  vat_gbp numeric NOT NULL DEFAULT 0,
  uk_vat boolean NOT NULL DEFAULT false,
  quote jsonb NOT NULL DEFAULT '{}'::jsonb,
  square_payment_link_id text,
  square_order_id text,
  square_payment_id text UNIQUE,
  square_event_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.region_subscriptions (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  vehicle_count integer NOT NULL DEFAULT 1 CHECK (vehicle_count >= 1),
  paid_until timestamptz NOT NULL,
  global_pass boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, region)
);

CREATE TABLE IF NOT EXISTS public.billing_processed_events (
  event_id text PRIMARY KEY,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.hs_deduct_forwarder_load_credit(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  remaining integer;
BEGIN
  UPDATE public.billing_accounts
     SET load_credits = load_credits - 1,
         updated_at = now()
   WHERE user_id = p_user_id
     AND onboarding_paid = true
     AND load_credits >= 1
  RETURNING load_credits INTO remaining;

  IF remaining IS NULL THEN
    RAISE EXCEPTION 'INSUFFICIENT_LOAD_CREDITS'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN remaining;
END;
$$;

REVOKE ALL ON FUNCTION public.hs_deduct_forwarder_load_credit(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.hs_deduct_forwarder_load_credit(uuid) TO service_role;
  END IF;
END
$$;

-- Shared exchange board. Text ids match the application load identifiers.
CREATE TABLE IF NOT EXISTS public.hs_exchange_loads (
  id text PRIMARY KEY,
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  status text NOT NULL DEFAULT 'open',
  public_exchange boolean NOT NULL DEFAULT true,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_vehicles (
  id text PRIMARY KEY,
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  archived boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_orders (
  id text PRIMARY KEY,
  load_id text,
  shipper_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  carrier_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_counter_offers (
  id text PRIMARY KEY,
  load_id text,
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  carrier_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_threads (
  id text PRIMARY KEY,
  load_id text,
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  participant_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_messages (
  id text PRIMARY KEY,
  thread_id text NOT NULL REFERENCES public.hs_exchange_threads (id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_exchange_workspaces (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, region)
);

CREATE TABLE IF NOT EXISTS public.hs_driver_pings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transport_id text NOT NULL,
  order_id text,
  driver_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  lat numeric NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lon numeric NOT NULL CHECK (lon >= -180 AND lon <= 180),
  accuracy_m numeric,
  heading numeric,
  speed_mps numeric,
  status text,
  eta timestamptz,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.hs_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  token text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  region text CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  prefs jsonb NOT NULL DEFAULT '{"matchingLoads":true,"counterOffers":true,"acceptedOffers":true,"deliveryAlerts":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (token)
);

CREATE TABLE IF NOT EXISTS public.hs_content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('load', 'profile', 'message', 'vehicle')),
  target_id text NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hs_user_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS public.hs_account_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  source text NOT NULL DEFAULT 'app'
);

CREATE INDEX IF NOT EXISTS hs_exchange_loads_region_status ON public.hs_exchange_loads (region, status, created_at DESC);
CREATE INDEX IF NOT EXISTS hs_exchange_loads_owner ON public.hs_exchange_loads (owner_id);
CREATE INDEX IF NOT EXISTS hs_exchange_vehicles_region ON public.hs_exchange_vehicles (region, archived);
CREATE INDEX IF NOT EXISTS hs_exchange_orders_party ON public.hs_exchange_orders (shipper_id, carrier_id, region);
CREATE INDEX IF NOT EXISTS hs_exchange_threads_owner ON public.hs_exchange_threads (owner_id, region);
CREATE INDEX IF NOT EXISTS hs_exchange_messages_thread ON public.hs_exchange_messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS hs_driver_pings_transport_time ON public.hs_driver_pings (transport_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS hs_driver_pings_driver ON public.hs_driver_pings (driver_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS hs_push_tokens_user ON public.hs_push_tokens (user_id, platform);
CREATE INDEX IF NOT EXISTS hs_content_reports_status ON public.hs_content_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS billing_transactions_user_created ON public.billing_transactions (user_id, created_at DESC);

ALTER TABLE public.billing_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.region_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_processed_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_loads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_counter_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_exchange_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_driver_pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_account_deletions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS billing_accounts_own ON public.billing_accounts;
CREATE POLICY billing_accounts_own ON public.billing_accounts
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS billing_transactions_own ON public.billing_transactions;
CREATE POLICY billing_transactions_own ON public.billing_transactions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS region_subscriptions_own ON public.region_subscriptions;
CREATE POLICY region_subscriptions_own ON public.region_subscriptions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS hs_exchange_loads_read ON public.hs_exchange_loads;
CREATE POLICY hs_exchange_loads_read ON public.hs_exchange_loads
  FOR SELECT TO authenticated
  USING (public_exchange = true OR (SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS hs_exchange_vehicles_read ON public.hs_exchange_vehicles;
CREATE POLICY hs_exchange_vehicles_read ON public.hs_exchange_vehicles
  FOR SELECT TO authenticated
  USING (archived = false OR (SELECT auth.uid()) = owner_id);

DROP POLICY IF EXISTS hs_exchange_workspaces_own ON public.hs_exchange_workspaces;
CREATE POLICY hs_exchange_workspaces_own ON public.hs_exchange_workspaces
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS hs_driver_pings_own ON public.hs_driver_pings;
CREATE POLICY hs_driver_pings_own ON public.hs_driver_pings
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = driver_id)
  WITH CHECK ((SELECT auth.uid()) = driver_id);

DROP POLICY IF EXISTS hs_push_tokens_own ON public.hs_push_tokens;
CREATE POLICY hs_push_tokens_own ON public.hs_push_tokens
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS hs_content_reports_own ON public.hs_content_reports;
CREATE POLICY hs_content_reports_own ON public.hs_content_reports
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = reporter_id);

DROP POLICY IF EXISTS hs_user_blocks_own ON public.hs_user_blocks;
CREATE POLICY hs_user_blocks_own ON public.hs_user_blocks
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = blocker_id)
  WITH CHECK ((SELECT auth.uid()) = blocker_id);

-- Server uses the database URL / service role. No anon writes.

COMMIT;
