CREATE TABLE public.ai_chat_usage (
  user_id uuid PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
REVOKE ALL ON public.ai_chat_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_chat_usage TO service_role;
ALTER TABLE public.ai_chat_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_ai_daily_quota(
  _user_id uuid,
  _limit integer,
  _window_seconds integer
)
RETURNS TABLE (allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window_started_at timestamptz;
  v_retry_seconds integer;
BEGIN
  IF _limit < 1 OR _limit > 1000 OR _window_seconds < 1 OR _window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid quota parameters' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.ai_chat_usage AS usage (
    user_id, window_started_at, request_count, updated_at
  ) VALUES (
    _user_id, v_now, 1, v_now
  )
  ON CONFLICT (user_id) DO UPDATE SET
    window_started_at = CASE
      WHEN usage.window_started_at + pg_catalog.make_interval(secs => _window_seconds) <= v_now THEN v_now
      ELSE usage.window_started_at
    END,
    request_count = CASE
      WHEN usage.window_started_at + pg_catalog.make_interval(secs => _window_seconds) <= v_now THEN 1
      ELSE usage.request_count + 1
    END,
    updated_at = v_now
  WHERE usage.window_started_at + pg_catalog.make_interval(secs => _window_seconds) <= v_now
     OR usage.request_count < _limit;

  IF FOUND THEN
    RETURN QUERY SELECT true, 0;
    RETURN;
  END IF;

  SELECT usage.window_started_at
    INTO v_window_started_at
    FROM public.ai_chat_usage AS usage
   WHERE usage.user_id = _user_id;

  IF v_window_started_at IS NULL THEN
    RETURN QUERY SELECT false, _window_seconds;
    RETURN;
  END IF;

  v_retry_seconds := GREATEST(
    1,
    CEIL(EXTRACT(EPOCH FROM (v_window_started_at + pg_catalog.make_interval(secs => _window_seconds) - v_now)))::integer
  );
  RETURN QUERY SELECT false, v_retry_seconds;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_ai_daily_quota(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_daily_quota(uuid, integer, integer) TO service_role;

CREATE INDEX IF NOT EXISTS idx_agent_recommendations_category_id
  ON public.agent_recommendations(category_id);