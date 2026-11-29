ALTER TABLE comidas.businesses
  ADD COLUMN IF NOT EXISTS area text,
  ADD COLUMN IF NOT EXISTS time_zone text,
  ADD COLUMN IF NOT EXISTS weekly_hours jsonb,
  ADD COLUMN IF NOT EXISTS action_kind text NOT NULL DEFAULT 'contact',
  ADD COLUMN IF NOT EXISTS action_url text;

-- Each weekday uses ISO numbering (Monday = 1). Closing earlier than opening
-- continues into the following day. Equal endpoints denote a 24-hour shift.
CREATE OR REPLACE FUNCTION comidas.directory_open(hours jsonb, zone text, instant timestamptz)
RETURNS boolean LANGUAGE sql STABLE STRICT SET search_path = '' AS $$
  WITH local_time AS (SELECT instant AT TIME ZONE zone AS ts),
  shifts AS (
    SELECT ts::time AS clock,
      hours -> extract(isodow FROM ts)::int::text AS today,
      hours -> extract(isodow FROM ts - interval '1 day')::int::text AS yesterday
    FROM local_time
  )
  SELECT coalesce(clock >= (today->>'open')::time AND
    (clock < (today->>'close')::time OR (today->>'close')::time <= (today->>'open')::time), false)
    OR coalesce((yesterday->>'close')::time <= (yesterday->>'open')::time
      AND clock < (yesterday->>'close')::time, false)
  FROM shifts
$$;

CREATE OR REPLACE FUNCTION public.save_business_directory_details(
  business_id uuid, area text, time_zone text, hours jsonb, action_kind text, action_url text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE slot record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM comidas.business_admins a WHERE a.business_id = $1
    AND a.user_id = (SELECT auth.uid()) AND a.can_edit_business) THEN
    RAISE insufficient_privilege;
  END IF;
  IF ($3 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names z WHERE z.name = $3))
    OR ($4 IS NOT NULL AND ($3 IS NULL OR jsonb_typeof($4) <> 'object'))
    OR $5 IS NULL OR $5 NOT IN ('contact', 'order', 'reserve')
    OR length($2) > 120 OR length($6) > 2048
    OR ($6 IS NOT NULL AND $6 !~ '^https://[^[:space:]/]+') THEN
    RAISE EXCEPTION 'Invalid directory settings';
  END IF;
  FOR slot IN SELECT * FROM jsonb_each($4) LOOP
    IF slot.key !~ '^[1-7]$' OR jsonb_typeof(slot.value) <> 'object'
      OR coalesce(slot.value->>'open','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      OR coalesce(slot.value->>'close','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN
      RAISE EXCEPTION 'Invalid opening hours';
    END IF;
  END LOOP;
  UPDATE comidas.businesses AS b SET area = nullif(trim($2),''), time_zone = $3,
    weekly_hours = $4, action_kind = $5, action_url = $6, updated_at = now() WHERE b.id = $1;
END $$;
REVOKE ALL ON FUNCTION public.save_business_directory_details FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_business_directory_details TO authenticated;

CREATE OR REPLACE FUNCTION public.search_business_directory(
  q text DEFAULT '', category text DEFAULT '', area text DEFAULT '', max_usd numeric DEFAULT NULL,
  open_now boolean DEFAULT false, page_number integer DEFAULT 1
) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH visible AS MATERIALIZED (
    SELECT b.id,b.name,b.slug,b.category,b.description,b.city,b.area,b.address,
      b.phone,b.whatsapp,b.email,b.website,b.instagram,b.action_kind,b.action_url,
      b.review_count,b.avg_rating,b.is_verified,b.profile_cf_image_id,b.weekly_hours,b.time_zone
    FROM comidas.businesses b WHERE b.is_active AND b.deleted_at IS NULL
  ), filtered AS MATERIALIZED (
    SELECT b.* FROM visible b WHERE
      ($1 = '' OR strpos(lower(b.name),lower($1)) > 0)
      AND ($2 = '' OR b.category::text = $2)
      AND ($3 = '' OR strpos(lower(concat_ws(' ',b.city,b.area)),lower($3)) > 0)
      AND (NOT $5 OR comidas.directory_open(b.weekly_hours,b.time_zone,now()))
      AND ($4 IS NULL OR EXISTS (
        SELECT 1 FROM comidas.products p
        JOIN comidas.menu_categories c ON c.id = p.category_id AND c.is_active
        JOIN comidas.menus m ON m.id = c.menu_id AND m.is_active AND m.business_id = b.id
        WHERE p.business_id = b.id AND p.is_active AND p.deleted_at IS NULL
          AND p.currency = 'USD' AND p.price <= $4))
  )
  SELECT jsonb_build_object('count',(SELECT count(*) FROM filtered),
    'categories',coalesce((SELECT jsonb_agg(DISTINCT category ORDER BY category) FROM visible),'[]'),
    'data',coalesce((SELECT jsonb_agg(to_jsonb(rows) ORDER BY name,id) FROM
      (SELECT * FROM filtered ORDER BY name,id LIMIT 24 OFFSET (greatest(1,$6)::bigint-1)*24) rows),'[]'))
$$;
REVOKE ALL ON FUNCTION public.search_business_directory FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_business_directory TO anon, authenticated;
