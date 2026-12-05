-- Serialize inserts per chat thread before checking the idempotency key.
-- A concurrent retry waits for the first insert, sees its committed row,
-- and reuses its sequence instead of incrementing chat_threads.last_seq again.
CREATE OR REPLACE FUNCTION public.chat_assign_seq()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  disappearing_seconds integer;
BEGIN
  SELECT t.disappearing_seconds INTO disappearing_seconds
    FROM public.chat_threads AS t
   WHERE t.id = NEW.thread_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'chat thread % not found', NEW.thread_id;
  END IF;

  IF NEW.client_msg_id IS NOT NULL THEN
    SELECT m.seq, m.disappears_at INTO NEW.seq, NEW.disappears_at
      FROM public.chat_messages AS m
     WHERE m.thread_id = NEW.thread_id AND m.client_msg_id = NEW.client_msg_id;
    IF FOUND THEN RETURN NEW; END IF;
  END IF;

  UPDATE public.chat_threads
     SET last_seq = last_seq + 1, last_message_at = now(), updated_at = now()
   WHERE id = NEW.thread_id
   RETURNING last_seq INTO NEW.seq;

  NEW.disappears_at := CASE WHEN disappearing_seconds IS NULL THEN NULL
    ELSE now() + make_interval(secs => disappearing_seconds) END;
  RETURN NEW;
END
$function$;
