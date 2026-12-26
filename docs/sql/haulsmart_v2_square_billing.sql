-- HaulSmart v2 prepaid Square billing. Additive only.
-- Does not drop or rewrite existing auth, exchange, enquiry or mobile schemas.
-- Apply with the migration owner after haulsmart_v2_exchange.sql.

BEGIN;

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
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS country text;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS uk_vat boolean;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS onboarding_paid boolean;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS vehicle_count integer;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS subscribed_regions text[];
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS carrier_paid_until timestamptz;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS load_credits integer;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.billing_accounts ADD COLUMN IF NOT EXISTS updated_at timestamptz;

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

ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS kind text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS status text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS reference_id text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS amount_minor integer;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS currency text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS ex_vat_gbp numeric;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS vat_gbp numeric;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS uk_vat boolean;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS quote jsonb;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS square_payment_link_id text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS square_order_id text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS square_payment_id text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS square_event_id text;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE public.billing_transactions ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.region_subscriptions (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  region text NOT NULL CHECK (region IN ('uk-eu', 'us', 'asia', 'au')),
  vehicle_count integer NOT NULL DEFAULT 1 CHECK (vehicle_count >= 1),
  paid_until timestamptz NOT NULL,
  global_pass boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, region)
);

ALTER TABLE public.region_subscriptions ADD COLUMN IF NOT EXISTS vehicle_count integer;
ALTER TABLE public.region_subscriptions ADD COLUMN IF NOT EXISTS paid_until timestamptz;
ALTER TABLE public.region_subscriptions ADD COLUMN IF NOT EXISTS global_pass boolean;
ALTER TABLE public.region_subscriptions ADD COLUMN IF NOT EXISTS updated_at timestamptz;

CREATE INDEX IF NOT EXISTS billing_transactions_user_created
  ON public.billing_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS billing_transactions_order
  ON public.billing_transactions (square_order_id);
CREATE INDEX IF NOT EXISTS region_subscriptions_paid_until
  ON public.region_subscriptions (user_id, paid_until);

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
GRANT EXECUTE ON FUNCTION public.hs_deduct_forwarder_load_credit(uuid) TO service_role;

ALTER TABLE public.billing_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.region_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS billing_accounts_own ON public.billing_accounts;
CREATE POLICY billing_accounts_own ON public.billing_accounts
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS billing_transactions_own ON public.billing_transactions;
CREATE POLICY billing_transactions_own ON public.billing_transactions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS region_subscriptions_own ON public.region_subscriptions;
CREATE POLICY region_subscriptions_own ON public.region_subscriptions
  FOR SELECT USING (auth.uid() = user_id);

COMMIT;
