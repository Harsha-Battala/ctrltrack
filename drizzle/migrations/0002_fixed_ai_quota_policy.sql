CREATE OR REPLACE FUNCTION public.consume_ai_request(_user_id uuid)
RETURNS TABLE (allowed boolean, retry_after_seconds integer)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT quota.allowed, quota.retry_after_seconds
    FROM public.consume_ai_daily_quota(_user_id, 25, 86400) AS quota;
$$;
REVOKE ALL ON FUNCTION public.consume_ai_request(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_request(uuid) TO service_role;