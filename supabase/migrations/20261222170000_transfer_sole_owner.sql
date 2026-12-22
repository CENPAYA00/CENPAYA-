-- One-time, audited CenPaya Owner transfer.
-- Moves sole Owner from the existing account to the explicitly approved account.
-- Protection triggers are disabled only inside this atomic migration transaction and
-- are re-enabled before commit. Any error aborts the transaction.

LOCK TABLE public.users, public.admin_permissions IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
  v_old_owner uuid := '8634c1c5-d961-4d0c-907a-300a75daca74';
  v_new_owner uuid := 'dfc9ebf7-6082-461b-8d1a-3b44e6e028a0';
  v_old_email text;
  v_new_email text;
  v_old_role text;
  v_new_role text;
  v_active_owner_roles integer;
  v_active_owner_permissions integer;
BEGIN
  SELECT email, role INTO v_old_email, v_old_role
  FROM public.users WHERE id = v_old_owner FOR UPDATE;
  SELECT email, role INTO v_new_email, v_new_role
  FROM public.users WHERE id = v_new_owner FOR UPDATE;

  IF v_old_email IS DISTINCT FROM 'samuelsenviter589@gmail.com'
     OR v_new_email IS DISTINCT FROM 'amadousenvite@gmail.com' THEN
    RAISE EXCEPTION 'Owner transfer identity check failed; no changes made';
  END IF;
  IF v_old_role IS DISTINCT FROM 'owner' OR v_new_role IS DISTINCT FROM 'user' THEN
    RAISE EXCEPTION 'Unexpected account roles (old %, new %); no changes made',
      v_old_role, v_new_role;
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE id IN (v_old_owner,v_new_owner)
             AND (banned OR is_deactivated)) THEN
    RAISE EXCEPTION 'One of the transfer accounts is banned or deactivated';
  END IF;

  SELECT count(*) INTO v_active_owner_roles
  FROM public.users WHERE role='owner';
  SELECT count(*) INTO v_active_owner_permissions
  FROM public.admin_permissions
  WHERE permission_key='owner' AND revoked_at IS NULL;

  IF v_active_owner_roles <> 1 OR v_active_owner_permissions <> 1
     OR NOT EXISTS (SELECT 1 FROM public.admin_permissions
                    WHERE user_id=v_old_owner AND permission_key='owner'
                      AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'Owner state is not the expected single-owner state';
  END IF;

  EXECUTE 'ALTER TABLE public.users DISABLE TRIGGER trg_enforce_single_owner';
  EXECUTE 'ALTER TABLE public.users DISABLE TRIGGER trg_prevent_role_change';
  EXECUTE 'ALTER TABLE public.users DISABLE TRIGGER trg_protect_owner';
  EXECUTE 'ALTER TABLE public.admin_permissions DISABLE TRIGGER trg_protect_owner_permission';

  UPDATE public.users SET role='user' WHERE id=v_old_owner;
  UPDATE public.users SET role='owner' WHERE id=v_new_owner;

  UPDATE public.admin_permissions
     SET revoked_at=now()
   WHERE user_id=v_old_owner AND permission_key='owner' AND revoked_at IS NULL;

  INSERT INTO public.admin_permissions(user_id,permission_key,granted_by)
  VALUES (v_new_owner,'owner',v_old_owner)
  ON CONFLICT (user_id,permission_key) DO UPDATE
    SET granted_by=EXCLUDED.granted_by, granted_at=now(), revoked_at=NULL;

  INSERT INTO public.admin_audit_log(
    actor_id, target_user_id, action, target_table, target_id, old_value, new_value
  ) VALUES (
    v_old_owner, v_new_owner, 'owner_transfer', 'users', v_new_owner,
    jsonb_build_object('owner_user_id',v_old_owner,'owner_email',v_old_email,'role','owner'),
    jsonb_build_object('owner_user_id',v_new_owner,'owner_email',v_new_email,'role','owner',
                       'previous_owner_role','user')
  );

  EXECUTE 'ALTER TABLE public.admin_permissions ENABLE TRIGGER trg_protect_owner_permission';
  EXECUTE 'ALTER TABLE public.users ENABLE TRIGGER trg_protect_owner';
  EXECUTE 'ALTER TABLE public.users ENABLE TRIGGER trg_prevent_role_change';
  EXECUTE 'ALTER TABLE public.users ENABLE TRIGGER trg_enforce_single_owner';
END
$$;
