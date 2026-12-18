CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, name text NOT NULL DEFAULT '', address jsonb);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE TABLE public.orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now(), items jsonb NOT NULL, address jsonb NOT NULL, payment_method text NOT NULL, total_cents integer NOT NULL, is_demo boolean NOT NULL DEFAULT true);
CREATE INDEX orders_user_created_idx ON public.orders(user_id, created_at DESC, id);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY orders_read ON public.orders FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE TABLE public.migration_identities (original_user_id text PRIMARY KEY, email text NOT NULL UNIQUE, profile jsonb NOT NULL DEFAULT '{}', auth_user_id uuid UNIQUE REFERENCES public.profiles(id));
GRANT ALL ON public.migration_identities TO service_role;
ALTER TABLE public.migration_identities ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.place_demo_order(p_items jsonb, p_address jsonb, p_payment text) RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); item jsonb; sub integer := 0; f integer; s integer; q integer; result public.orders;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to place an order'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 18 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF p_payment NOT IN ('UPI','Card','Wallet','Cash on delivery') THEN RAISE EXCEPTION 'Choose a payment method'; END IF;
 IF length(trim(p_address->>'name')) < 2 OR length(trim(p_address->>'line')) < 6 OR length(trim(p_address->>'city')) < 2 OR coalesce(p_address->>'pin','') !~ '^\d{6}$' OR length(regexp_replace(coalesce(p_address->>'phone',''),'\D','','g')) NOT BETWEEN 10 AND 13 THEN RAISE EXCEPTION 'Complete your delivery address'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  f := (item->>'f')::integer; s := (item->>'s')::integer; q := (item->>'q')::integer;
  IF f IS NULL OR s IS NULL OR q IS NULL OR f NOT BETWEEN 0 AND 5 OR s NOT BETWEEN 0 AND 2 OR q NOT BETWEEN 1 AND 99 THEN RAISE EXCEPTION 'Invalid drink or quantity'; END IF;
  sub := sub + ((ARRAY[650,625,675,660,645,695])[f+1] + (ARRAY[0,125,225])[s+1]) * q;
 END LOOP;
 INSERT INTO public.orders(user_id,items,address,payment_method,total_cents) VALUES(uid,p_items,p_address,p_payment,sub + CASE WHEN sub >= 2500 THEN 0 ELSE 299 END) RETURNING * INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.place_demo_order(jsonb,jsonb,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_demo_order(jsonb,jsonb,text) TO authenticated;