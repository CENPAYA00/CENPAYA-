-- CenPaya production schema reconciliation snapshot
-- Captured: 2026-12-06 from Supabase project vtfwglrjjznxxujrlcnb.
--
-- IMPORTANT:
--   * This is a RECOVERY SNAPSHOT, NOT an automatically-applied migration.
--   * It records verified production definitions that were absent from GitHub main.
--   * It is not a substitute for the 124 unrecovered historical migration bodies.
--   * Review prerequisites and compare against a clean database before using it.
--   * This file has NOT been executed against production.
--
-- Verified production state at capture:
--   * 134 migration versions in Supabase migration history.
--   * public.chat_messages is HASH partitioned into 16 partitions (p0..p15).
--   * marketplace_checkout_idempotency exists with a unique (user_id,idempotency_key)
--     key and a partial order_id index.
--   * 14 active moderation keyword rules exist.
--   * Moderation review/appeal/AI-queue functions are installed.
--   * api_exec delegates to _api_run and has an explicit pg_temp search_path.
--   * Retired D1 sync machinery and legacy archive tables were reported removed
--     by the production migration history.
--
-- This snapshot intentionally avoids DROP statements, data deletion, and any
-- automatic production execution. Objects that depend on earlier CenPaya schema
-- (users, listings, chat_threads, chat_messages, notifications, etc.) must exist.

BEGIN;

-- ---------------------------------------------------------------------------
-- Marketplace checkout idempotency (production table shape verified)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketplace_checkout_idempotency (
  user_id uuid NOT NULL,
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  order_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_checkout_idempotency_pkey
    PRIMARY KEY (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS marketplace_checkout_idempotency_order_id_idx
  ON public.marketplace_checkout_idempotency (order_id)
  WHERE order_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Chat message hash partition layout (16 partitions, modulus 16)
-- Requires public.chat_messages to already exist as a HASH-partitioned parent.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chat_messages_p0
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 0);
CREATE TABLE IF NOT EXISTS public.chat_messages_p1
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 1);
CREATE TABLE IF NOT EXISTS public.chat_messages_p2
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 2);
CREATE TABLE IF NOT EXISTS public.chat_messages_p3
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 3);
CREATE TABLE IF NOT EXISTS public.chat_messages_p4
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 4);
CREATE TABLE IF NOT EXISTS public.chat_messages_p5
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 5);
CREATE TABLE IF NOT EXISTS public.chat_messages_p6
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 6);
CREATE TABLE IF NOT EXISTS public.chat_messages_p7
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 7);
CREATE TABLE IF NOT EXISTS public.chat_messages_p8
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 8);
CREATE TABLE IF NOT EXISTS public.chat_messages_p9
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 9);
CREATE TABLE IF NOT EXISTS public.chat_messages_p10
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 10);
CREATE TABLE IF NOT EXISTS public.chat_messages_p11
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 11);
CREATE TABLE IF NOT EXISTS public.chat_messages_p12
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 12);
CREATE TABLE IF NOT EXISTS public.chat_messages_p13
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 13);
CREATE TABLE IF NOT EXISTS public.chat_messages_p14
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 14);
CREATE TABLE IF NOT EXISTS public.chat_messages_p15
  PARTITION OF public.chat_messages FOR VALUES WITH (MODULUS 16, REMAINDER 15);

-- ---------------------------------------------------------------------------
-- Hardened API execution wrapper (definitions captured from production)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._api_run(
  p_sql text,
  p_params jsonb,
  p_swallow boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'api', 'public', 'extensions'
AS $function$
DECLARE
  s text := p_sql;
  head text;
  parts text[];
  nums int[];
  out text;
  k int;
  rows jsonb;
  n int := 0;
BEGIN
  PERFORM set_config('statement_timeout', '10000', true);
  head := lower(substring(ltrim(s) from '^\\w+'));
  IF head IS NULL OR head NOT IN ('select','insert','update','delete','with') THEN
    RAISE EXCEPTION 'statement type not allowed';
  END IF;
  IF position(';' in s) > 0 THEN
    RAISE EXCEPTION 'multiple statements not allowed';
  END IF;
  parts := regexp_split_to_array(s, '\\$\\d+');
  nums := ARRAY(
    SELECT (m)[1]::int
    FROM regexp_matches(s, '\\$(\\d+)', 'g') m
  );
  out := parts[1];
  FOR k IN 1 .. coalesce(array_length(nums, 1), 0) LOOP
    out := out || quote_nullable(p_params ->> (nums[k] - 1)) || parts[k + 1];
  END LOOP;
  BEGIN
    IF head IN ('select','with') THEN
      EXECUTE 'select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from (' || out || ') q'
        INTO rows;
      RETURN jsonb_build_object('rows', rows, 'changes', 0);
    ELSIF out ~* '\\mreturning\\M' THEN
      EXECUTE 'with q as (' || out || ') select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from q'
        INTO rows;
      RETURN jsonb_build_object('rows', rows, 'changes', jsonb_array_length(rows));
    ELSE
      EXECUTE out;
      GET DIAGNOSTICS n = ROW_COUNT;
      RETURN jsonb_build_object('rows', '[]'::jsonb, 'changes', n);
    END IF;
  EXCEPTION
    WHEN invalid_text_representation OR invalid_datetime_format
      OR datetime_field_overflow OR numeric_value_out_of_range THEN
      IF p_swallow THEN
        RETURN jsonb_build_object('rows', '[]'::jsonb, 'changes', 0);
      END IF;
      RAISE;
  END;
END
$function$;

CREATE OR REPLACE FUNCTION public.api_exec(
  p_sql text,
  p_params jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE sql
SET search_path TO 'api', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT public._api_run(p_sql, p_params, true)
$function$;

-- ---------------------------------------------------------------------------
-- Moderation helpers and workflow functions (captured from production)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_moderation_reviewer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(public.is_super_admin(), false) OR EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = (SELECT auth.uid())
      AND coalesce(u.banned, false) = false
      AND u.role IN ('owner','super_admin','admin','vice_admin','moderator','support_agent','staff_member')
  )
$function$;

CREATE OR REPLACE FUNCTION public._mod_notify(
  p_user uuid, p_type text, p_entity text, p_id text, p_title text, p_body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  BEGIN
    INSERT INTO public.notifications(recipient_id, notification_type, entity_type, entity_id, title, body)
    VALUES (p_user, p_type, p_entity, p_id, p_title, left(p_body, 500));
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_scan(p_text text)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(
    jsonb_agg(jsonb_build_object('rule_id', r.id, 'category', r.category, 'severity', r.severity)),
    '[]'::jsonb
  )
  FROM public.moderation_rules r
  WHERE r.active AND p_text IS NOT NULL AND length(p_text) > 2
    AND lower(p_text) ~* r.pattern
$function$;

CREATE OR REPLACE FUNCTION public.moderation_appeal(
  p_target_id text,
  p_note text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING errcode = '42501';
  END IF;
  UPDATE public.moderation_flags
  SET status = 'open', appeal_note = left(p_note, 1000), appealed_at = now()
  WHERE target_user_id = auth.uid()
    AND status = 'actioned'
    AND auto_action = 'rejected'
    AND (target_id = p_target_id OR listing_id::text = p_target_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_claim_pending(p_limit integer DEFAULT 10)
RETURNS SETOF public.moderation_flags
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.moderation_flags
  SET status = 'open',
      ai_reason = coalesce(ai_reason, 'ai_unavailable_needs_human_review'),
      locked_until = NULL
  WHERE status = 'pending_ai' AND attempts >= 3 AND source <> 'ai_text';

  UPDATE public.moderation_flags
  SET status = 'advisory', ai_reason = 'ai_text_scan_unavailable', locked_until = NULL
  WHERE status = 'pending_ai' AND attempts >= 3 AND source = 'ai_text';

  RETURN QUERY
  UPDATE public.moderation_flags f
  SET attempts = f.attempts + 1, locked_until = now() + interval '5 minutes'
  WHERE f.id IN (
    SELECT id FROM public.moderation_flags
    WHERE status = 'pending_ai' AND (locked_until IS NULL OR locked_until < now())
    ORDER BY created_at
    LIMIT greatest(1, least(p_limit, 50))
    FOR UPDATE SKIP LOCKED
  )
  RETURNING f.*;
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_flags_list(
  p_status text DEFAULT 'open',
  p_limit integer DEFAULT 100
)
RETURNS SETOF public.moderation_flags
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT public.is_moderation_reviewer() THEN
    RAISE EXCEPTION 'not authorized' USING errcode = '42501';
  END IF;
  RETURN QUERY
  SELECT *
  FROM public.moderation_flags
  WHERE status = p_status
  ORDER BY (appealed_at IS NOT NULL) DESC, (severity = 'high') DESC, created_at DESC
  LIMIT greatest(1, least(p_limit, 500));
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_flag_resolve(
  p_id uuid, p_status text, p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE f public.moderation_flags; tbl text;
BEGIN
  IF NOT public.is_moderation_reviewer() THEN
    RAISE EXCEPTION 'not authorized' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('dismissed','actioned') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  SELECT * INTO f FROM public.moderation_flags WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.moderation_flags
  SET status = p_status, review_note = left(p_note, 500),
      reviewed_by = auth.uid(), reviewed_at = now(),
      auto_action = CASE WHEN p_status = 'actioned' THEN 'rejected' ELSE NULL END
  WHERE id = p_id;
  tbl := CASE f.target_type
    WHEN 'post' THEN 'posts'
    WHEN 'post_comment' THEN 'post_comments'
    WHEN 'community_post' THEN 'community_posts'
    WHEN 'community_comment' THEN 'community_post_comments'
  END;
  IF tbl IS NOT NULL THEN
    EXECUTE format(
      'update public.%I set status = %L where id::text = %L',
      tbl,
      CASE WHEN p_status = 'actioned' THEN 'rejected' ELSE coalesce(f.prev_status, 'published') END,
      f.target_id
    );
  END IF;
  IF f.listing_id IS NOT NULL THEN
    PERFORM public.moderation_resolve_listing(f.listing_id);
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_resolve_listing(p_listing uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE l public.listings; h8 text; n_act int; n_pend int; n_open int; cat text;
BEGIN
  SELECT * INTO l FROM public.listings WHERE id = p_listing;
  IF NOT FOUND THEN RETURN; END IF;
  h8 := left(coalesce(l.moderation_hash, ''), 8);
  SELECT count(*) FILTER (WHERE status = 'actioned'),
         count(*) FILTER (WHERE status = 'pending_ai'),
         count(*) FILTER (WHERE status = 'open'),
         (array_agg(category) FILTER (WHERE status = 'actioned'))[1]
  INTO n_act, n_pend, n_open, cat
  FROM public.moderation_flags
  WHERE listing_id = p_listing AND target_id LIKE p_listing::text || ':' || h8 || '%';
  PERFORM set_config('cenpaya.mod_bypass', '1', true);
  IF n_act > 0 THEN
    IF l.moderation_status <> 'removed' THEN
      UPDATE public.listings
      SET moderation_status = 'removed',
          moderation_reason = 'Rejected: content breaks marketplace rules' || coalesce(' (' || cat || ')', '')
      WHERE id = p_listing;
      PERFORM public._mod_notify(
        l.seller_id, 'listing_rejected', 'listing', p_listing::text,
        'Listing rejected', 'Your listing was rejected because it breaks marketplace rules. You can edit it or appeal.'
      );
    END IF;
  ELSIF n_pend = 0 AND n_open = 0 THEN
    IF l.moderation_status <> 'approved' THEN
      UPDATE public.listings SET moderation_status = 'approved', moderation_reason = NULL WHERE id = p_listing;
      PERFORM public._mod_notify(
        l.seller_id, 'listing_approved', 'listing', p_listing::text,
        'Listing approved', 'Your listing passed the safety check and is live.'
      );
    END IF;
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.moderation_complete(
  p_id uuid, p_verdict text, p_category text, p_confidence double precision,
  p_reason text, p_model text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE f public.moderation_flags; rejectable boolean; auto boolean; new_status text;
BEGIN
  SELECT * INTO f FROM public.moderation_flags WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  rejectable := f.target_type IN ('listing','listing_image','post','post_comment','community_post','community_comment');
  auto := p_verdict = 'high' AND rejectable AND f.source <> 'ai_text'
          AND coalesce(p_confidence, 0) >= 0.85;
  new_status := CASE
    WHEN f.source = 'ai_text' THEN CASE WHEN p_verdict = 'clean' THEN 'dismissed' ELSE 'advisory' END
    WHEN p_verdict = 'clean' THEN 'dismissed'
    WHEN auto THEN 'actioned'
    ELSE 'open'
  END;
  UPDATE public.moderation_flags
  SET status = new_status,
      auto_action = CASE WHEN auto THEN 'rejected' END,
      severity = CASE WHEN p_verdict = 'high' THEN 'high' ELSE severity END,
      category = coalesce(p_category, category),
      ai_confidence = p_confidence,
      ai_reason = left(p_reason, 500),
      ai_model = p_model,
      locked_until = NULL
  WHERE id = p_id;
  IF auto AND f.target_type IN ('post','post_comment','community_post','community_comment') THEN
    EXECUTE format(
      'update public.%I set status = %L where id::text = %L',
      CASE f.target_type
        WHEN 'post' THEN 'posts'
        WHEN 'post_comment' THEN 'post_comments'
        WHEN 'community_post' THEN 'community_posts'
        ELSE 'community_post_comments'
      END,
      'rejected', f.target_id
    );
    PERFORM public._mod_notify(
      f.target_user_id, 'content_rejected', f.target_type, f.target_id,
      'Content rejected', 'Your post or comment was rejected because it breaks community rules. You can appeal.'
    );
  END IF;
  IF f.listing_id IS NOT NULL THEN
    PERFORM public.moderation_resolve_listing(f.listing_id);
  END IF;
END
$function$;

-- Marketplace chat engine definitions captured from production.
CREATE OR REPLACE FUNCTION public.marketplace_inbox(
  p_role text DEFAULT 'all',
  p_limit integer DEFAULT 50,
  p_before timestamptz DEFAULT NULL
)
RETURNS TABLE(
  thread_id text, listing_id uuid, snapshot jsonb, my_role text,
  other_user_id uuid, other_username text, other_avatar text,
  last_message text, last_message_at timestamptz, unread_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT t.id, t.listing_id, t.listing_snapshot,
         CASE WHEN t.created_by = (SELECT auth.uid()) THEN 'buyer' ELSE 'seller' END,
         o.user_id, u.username, u.avatar_url,
         (SELECT m.message_text FROM public.chat_messages m
          WHERE m.thread_id = t.id AND m.message_type <> 'system'
          ORDER BY m.seq DESC LIMIT 1),
         coalesce(t.last_message_at, t.created_at),
         (SELECT count(*) FROM public.chat_messages m
          WHERE m.thread_id = t.id
            AND m.sender_id <> (SELECT auth.uid())
            AND m.message_type <> 'system'
            AND m.created_at > coalesce(me.last_read_at, '1970-01-01'::timestamptz))
  FROM public.chat_thread_members me
  JOIN public.chat_threads t ON t.id = me.thread_id AND t.thread_type = 'marketplace'
  JOIN public.chat_thread_members o ON o.thread_id = t.id AND o.user_id <> me.user_id
  JOIN public.users u ON u.id = o.user_id
  WHERE me.user_id = (SELECT auth.uid())
    AND me.left_at IS NULL
    AND (p_role = 'all'
      OR (p_role = 'buying' AND t.created_by = me.user_id)
      OR (p_role = 'selling' AND t.created_by <> me.user_id))
    AND (p_before IS NULL OR coalesce(t.last_message_at, t.created_at) < p_before)
  ORDER BY coalesce(t.last_message_at, t.created_at) DESC
  LIMIT greatest(1, least(p_limit, 100))
$function$;

CREATE OR REPLACE FUNCTION public.start_marketplace_chat(
  p_listing uuid, p_text text, p_client_msg_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  me uuid := (SELECT auth.uid());
  l public.listings;
  k text;
  tid text;
  created boolean := false;
  msg public.chat_messages;
  txt text := btrim(coalesce(p_text, ''));
  snap jsonb;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not authenticated' USING errcode = '42501'; END IF;
  IF length(txt) = 0 THEN RAISE EXCEPTION 'message is empty'; END IF;
  IF length(txt) > 2000 THEN RAISE EXCEPTION 'message is too long'; END IF;
  SELECT * INTO l FROM public.listings WHERE id = p_listing AND removed_at IS NULL;
  IF NOT FOUND OR l.moderation_status <> 'approved' THEN RAISE EXCEPTION 'listing unavailable'; END IF;
  IF l.seller_id = me THEN RAISE EXCEPTION 'you cannot message your own listing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = l.seller_id AND coalesce(banned, false) = false) THEN
    RAISE EXCEPTION 'seller unavailable';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_id = me AND b.blocked_id = l.seller_id)
       OR (b.blocker_id = l.seller_id AND b.blocked_id = me)
  ) THEN RAISE EXCEPTION 'blocked'; END IF;
  k := 'mkt:' || p_listing::text || ':' || me::text;
  SELECT id INTO tid FROM public.chat_threads WHERE direct_key = k;
  IF tid IS NULL THEN
    IF (SELECT count(*) FROM public.chat_threads
        WHERE created_by = me AND thread_type = 'marketplace'
          AND created_at > now() - interval '1 hour') >= 20 THEN
      RAISE EXCEPTION 'too many new conversations, try again later';
    END IF;
    snap := jsonb_build_object(
      'title', l.title, 'price', coalesce(l.price, l.price_min),
      'currency', l.currency_code, 'city', l.location_city,
      'image', (l.images)[1], 'listing_type', l.listing_type, 'seller_id', l.seller_id
    );
    INSERT INTO public.chat_threads(thread_type, direct_key, created_by, listing_id, listing_snapshot, title)
    VALUES ('marketplace', k, me, p_listing, snap, left(l.title, 120))
    RETURNING id INTO tid;
    INSERT INTO public.chat_thread_members(thread_id, user_id, role, joined_at, chat_theme)
    VALUES (tid, me, 'member', now(), 'default'), (tid, l.seller_id, 'member', now(), 'default');
    PERFORM public._chat_notice(tid, me, 'marketplace_escrow_notice');
    created := true;
  ELSE
    UPDATE public.chat_thread_members SET left_at = NULL
    WHERE thread_id = tid AND user_id = me AND left_at IS NOT NULL;
  END IF;
  msg := public.send_chat_message(
    tid, coalesce(nullif(p_client_msg_id, ''), gen_random_uuid()::text), txt, 'text'
  );
  BEGIN
    INSERT INTO public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, title, body)
    VALUES (
      l.seller_id, me, 'marketplace_message', 'chat_thread', tid,
      'New message about "' || left(l.title, 60) || '"', left(txt, 120)
    );
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN jsonb_build_object('thread_id', tid, 'created', created, 'message_id', msg.id, 'seq', msg.seq);
END
$function$;

CREATE OR REPLACE FUNCTION public.send_chat_message(
  p_thread text, p_client_msg_id text, p_text text, p_type text DEFAULT 'text'
)
RETURNS public.chat_messages
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE r public.chat_messages;
BEGIN
  -- Return an existing row first so a retry never burns a sequence number.
  SELECT * INTO r
  FROM public.chat_messages
  WHERE thread_id = p_thread
    AND client_msg_id = p_client_msg_id
    AND sender_id = (SELECT auth.uid());
  IF FOUND THEN RETURN r; END IF;
  INSERT INTO public.chat_messages(thread_id, sender_id, client_msg_id, message_text, message_type, status)
  VALUES (p_thread, (SELECT auth.uid()), p_client_msg_id, p_text, p_type, 'sent')
  ON CONFLICT (thread_id, client_msg_id)
  DO UPDATE SET client_msg_id = EXCLUDED.client_msg_id
  RETURNING * INTO r;
  RETURN r;
END
$function$;

COMMIT;

-- Remaining production objects requiring a full catalog dump before this can
-- be called a complete restore:
--   * full CREATE TABLE/constraint/sequence definitions for moderation tables
--   * moderation_scan_row trigger function and its per-table trigger wiring
--   * all RLS policies and grants for the newly introduced objects
--   * the full checkout RPC/function body and its authorization contract
--   * publication membership and any cron/extension configuration
--   * complete schema for all 134 migration versions

-- ---------------------------------------------------------------------------
-- Verified live escrow insert sanitizer (captured 2026-12-06)
-- This is the current production function definition, NOT the recovered
-- historical SQL body of migration 20261206115604.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.orders_sanitize_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.is_payment_worker() then
    new.escrow_status := 'hold';
    new.dispute_hold := false;
    new.buyer_confirmed_received := false;   new.buyer_confirmed_received_at := null;
    new.seller_confirmed_delivered := false; new.seller_confirmed_delivered_at := null;
    new.delivery_proof_verified := false;    new.delivery_verified_at := null;
    new.auto_release_deadline_at := null;
    new.photo_proof_url := null;             new.photo_proof_hash := null;
    new.delivery_method := null;             new.tracking_number := null;
    new.estimated_delivery_at := null;
  end if;
  return new;
end $function$;
