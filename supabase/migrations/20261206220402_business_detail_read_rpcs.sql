-- The public detail page is used by both visitors and signed-in users.
-- Narrow definer reads keep comidas private. Always check the parent as well
-- as the child: an active FAQ or published post can belong to a hidden business.
CREATE OR REPLACE FUNCTION public.get_faqs_by_business(p_business_id uuid)
RETURNS TABLE (
  id uuid, business_id uuid, question text, answer text, sort_order integer,
  is_active boolean, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.id, f.business_id, f.question, f.answer, f.sort_order,
         f.is_active, f.created_at, f.updated_at
  FROM comidas.faqs f
  JOIN comidas.businesses b ON b.id = f.business_id
  WHERE b.id = p_business_id AND b.is_active AND b.deleted_at IS NULL AND f.is_active
  ORDER BY f.sort_order, f.id
$$;

CREATE OR REPLACE FUNCTION public.get_posts_by_business(p_business_id uuid)
RETURNS TABLE (
  id uuid, business_id uuid, title text, slug text, excerpt text, content text,
  cover_cf_image_id text, status text, published_at timestamptz,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, p.business_id, p.title, p.slug, p.excerpt, p.content,
         p.cover_cf_image_id, p.status::text, p.published_at, p.created_at, p.updated_at
  FROM comidas.posts p
  JOIN comidas.businesses b ON b.id = p.business_id
  WHERE b.id = p_business_id AND b.is_active AND b.deleted_at IS NULL
    AND p.status = 'PUBLISHED' AND (p.published_at IS NULL OR p.published_at <= now())
  ORDER BY coalesce(p.published_at, p.created_at) DESC, p.id
$$;

-- A visible profile does not imply consent to advertise its relationship to
-- a business. Until there is relationship-specific consent, only the signed-in
-- member can see their own entry. Visitors receive an empty list.
CREATE OR REPLACE FUNCTION public.get_business_followers_preview(p_business_id uuid, p_limit integer)
RETURNS TABLE (id uuid, name text, username text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, coalesce(nullif(p.display_name, ''), p.username, ''), p.username, p.avatar_url
  FROM public.profiles p
  JOIN comidas.business_follows r ON r.user_id = p.id
  JOIN comidas.businesses b ON b.id = r.business_id
  WHERE p.id = (SELECT auth.uid()) AND b.id = p_business_id
    AND b.is_active AND b.deleted_at IS NULL
  LIMIT least(6, greatest(0, p_limit))
$$;

CREATE OR REPLACE FUNCTION public.get_business_customers_preview(p_business_id uuid, p_limit integer)
RETURNS TABLE (id uuid, name text, username text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, coalesce(nullif(p.display_name, ''), p.username, ''), p.username, p.avatar_url
  FROM public.profiles p
  JOIN comidas.business_customers r ON r.user_id = p.id
  JOIN comidas.businesses b ON b.id = r.business_id
  WHERE p.id = (SELECT auth.uid()) AND b.id = p_business_id
    AND b.is_active AND b.deleted_at IS NULL
  LIMIT least(6, greatest(0, p_limit))
$$;

REVOKE ALL ON FUNCTION
  public.get_faqs_by_business(uuid), public.get_posts_by_business(uuid),
  public.get_business_followers_preview(uuid, integer), public.get_business_customers_preview(uuid, integer)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.get_faqs_by_business(uuid), public.get_posts_by_business(uuid),
  public.get_business_followers_preview(uuid, integer), public.get_business_customers_preview(uuid, integer)
TO anon, authenticated;
