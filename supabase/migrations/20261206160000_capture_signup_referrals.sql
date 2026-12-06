-- Attribute a new Supabase Auth user to a valid referral code.
-- Existing reward amounts, eligibility, and payout triggers remain unchanged.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_username text;
  v_country text;
  v_referral_code text;
  v_referrer_id uuid;
BEGIN
  v_username := coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1));
  v_country := coalesce(new.raw_user_meta_data->>'country_iso', 'CM');

  IF EXISTS (SELECT 1 FROM public.users WHERE id = new.id) THEN
    RETURN new;
  END IF;

  IF EXISTS (SELECT 1 FROM public.users WHERE username = v_username) THEN
    v_username := v_username || '_' || substr(new.id::text, 1, 6);
  END IF;

  v_referral_code := upper(nullif(btrim(new.raw_user_meta_data->>'referral_code'), ''));
  IF v_referral_code IS NOT NULL THEN
    SELECT id INTO v_referrer_id
    FROM public.users
    WHERE referral_code = v_referral_code
      AND id <> new.id
      AND deleted_at IS NULL;
  END IF;

  INSERT INTO public.users (id, username, email, phone, is_email_verified, country_iso, role, referred_by)
  VALUES (new.id, v_username, new.email, new.phone, new.email_confirmed_at IS NOT NULL, v_country, 'user', v_referrer_id);

  IF v_referrer_id IS NOT NULL THEN
    PERFORM public.create_referral(v_referrer_id, new.id);
  END IF;

  RETURN new;
END;
$function$;
