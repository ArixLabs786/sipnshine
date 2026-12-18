CREATE OR REPLACE FUNCTION public.place_demo_order(p_items jsonb, p_address jsonb, p_payment text) RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); item jsonb; sub integer := 0; f integer; s integer; q integer; result public.orders;
BEGIN
 IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=uid AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Verify your email and sign in to place an order'; END IF;
 IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 18 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF p_payment IS NULL OR p_payment NOT IN ('UPI','Card','Wallet','Cash on delivery') THEN RAISE EXCEPTION 'Choose a payment method'; END IF;
 IF p_address IS NULL OR jsonb_typeof(p_address) IS DISTINCT FROM 'object' OR length(trim(coalesce(p_address->>'name',''))) < 2 OR length(trim(coalesce(p_address->>'line',''))) < 6 OR length(trim(coalesce(p_address->>'city',''))) < 2 OR coalesce(p_address->>'pin','') !~ '^\d{6}$' OR length(regexp_replace(coalesce(p_address->>'phone',''),'\D','','g')) NOT BETWEEN 10 AND 13 THEN RAISE EXCEPTION 'Complete your delivery address'; END IF;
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