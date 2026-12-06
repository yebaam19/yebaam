-- Auth creates the user and may attach app_metadata in a subsequent UPDATE
-- within the same transaction. on_auth_user_created allocates the profile first.
-- Only the privileged password-signup action sets this app_metadata field.
CREATE OR REPLACE FUNCTION public.finish_password_signup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  signup jsonb := NEW.raw_app_meta_data->'password_signup';
BEGIN
  UPDATE public.profiles SET
    first_name = signup->>'first_name', last_name = signup->>'last_name',
    middle_name = signup->>'middle_name', second_last_name = signup->>'second_last_name',
    birth_date = (signup->>'birth_date')::date, gender = signup->>'gender',
    country = signup->>'country', state = signup->>'state', city = signup->>'city',
    occupation = signup->>'occupation'
  WHERE id = NEW.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missing signup profile';
  END IF;

  -- Keep the consent receipt in server-controlled metadata. Remove the
  -- transient profile payload before any session can be issued.
  UPDATE auth.users SET raw_app_meta_data = (raw_app_meta_data - 'password_signup')
    || jsonb_build_object('signup_terms', jsonb_build_object(
      'accepted_at', transaction_timestamp(), 'sha256', signup->>'terms_sha256'))
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finish_password_signup() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS yebaam_finish_password_signup ON auth.users;
CREATE TRIGGER yebaam_finish_password_signup AFTER INSERT OR UPDATE OF raw_app_meta_data ON auth.users
FOR EACH ROW WHEN (NEW.raw_app_meta_data ? 'password_signup')
EXECUTE FUNCTION public.finish_password_signup();

-- Recover a pending password signup by its normalized address. The server
-- only needs the unconfirmed user's id, never a page of other accounts.
CREATE OR REPLACE FUNCTION public.pending_password_signup_id(p_email text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM auth.users
  WHERE email = lower(trim(p_email)) AND email_confirmed_at IS NULL
    AND deleted_at IS NULL AND NOT is_sso_user
    AND encrypted_password IS NOT NULL AND encrypted_password <> ''
$$;
REVOKE ALL ON FUNCTION public.pending_password_signup_id(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pending_password_signup_id(text) TO service_role;
