
-- 1. Signup can only pick artist or client
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _role text := CASE WHEN NEW.raw_user_meta_data->>'role' = 'artist' THEN 'artist' ELSE 'client' END;
BEGIN
  INSERT INTO public.users (id, email, name, role)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), _role::user_role)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, name = COALESCE(EXCLUDED.name, users.name);

  INSERT INTO public.profiles (id, email, full_name, role, account_status)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), _role, 'approved')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = COALESCE(EXCLUDED.full_name, profiles.full_name);
  RETURN NEW;
END; $$;

-- 2. Privileged functions: server only
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.record_artwork_sale(uuid, uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_artwork_sale(uuid, uuid, numeric) TO service_role;
REVOKE EXECUTE ON FUNCTION public.cleanup_old_notifications() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_notifications() TO service_role;

-- 3. Stats only for the artist themself or admins
CREATE OR REPLACE FUNCTION public.get_artist_stats(artist_uuid uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE stats JSON;
BEGIN
  IF auth.uid() IS DISTINCT FROM artist_uuid AND NOT public.is_admin(auth.uid()) AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT json_build_object(
    'total_artworks', COALESCE((SELECT COUNT(*) FROM public.artworks WHERE artist_id = artist_uuid), 0),
    'approved_artworks', COALESCE((SELECT COUNT(*) FROM public.artworks WHERE artist_id = artist_uuid AND approval_status = 'approved'), 0),
    'total_views', COALESCE((SELECT SUM(views_count) FROM public.artworks WHERE artist_id = artist_uuid), 0),
    'total_likes', COALESCE((SELECT SUM(likes_count) FROM public.artworks WHERE artist_id = artist_uuid), 0),
    'total_followers', COALESCE((SELECT COUNT(*) FROM public.follows WHERE artist_id = artist_uuid), 0),
    'pending_projects', COALESCE((SELECT COUNT(*) FROM public.projects WHERE artist_id = artist_uuid AND status = 'pending'), 0)
  ) INTO stats;
  RETURN stats;
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_artist_stats(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.get_artist_dashboard_stats(artist_uuid uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE stats JSON; current_month_start DATE;
BEGIN
  IF auth.uid() IS DISTINCT FROM artist_uuid AND NOT public.is_admin(auth.uid()) AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  current_month_start := date_trunc('month', CURRENT_DATE);
  SELECT json_build_object(
    'total_artworks', COALESCE((SELECT COUNT(*) FROM public.artworks WHERE artist_id = artist_uuid), 0),
    'total_views', COALESCE((SELECT SUM(views_count) FROM public.artworks WHERE artist_id = artist_uuid), 0),
    'monthly_earnings', COALESCE((SELECT SUM(amount) FROM public.sales WHERE artist_id = artist_uuid AND created_at >= current_month_start), 0),
    'total_followers', COALESCE((SELECT COUNT(*) FROM public.follows WHERE artist_id = artist_uuid), 0),
    'total_sales', COALESCE((SELECT COUNT(*) FROM public.sales WHERE artist_id = artist_uuid), 0),
    'total_earnings', COALESCE((SELECT SUM(amount) FROM public.sales WHERE artist_id = artist_uuid), 0)
  ) INTO stats;
  RETURN stats;
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_artist_dashboard_stats(uuid) FROM PUBLIC, anon;

-- 4. Views are recorded only for the signed-in caller
CREATE OR REPLACE FUNCTION public.increment_artwork_views(artwork_uuid uuid, user_uuid uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE new_view_count INTEGER; _inserted integer;
BEGIN
  IF auth.uid() IS NULL OR user_uuid IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.artwork_views (user_id, artwork_id)
  VALUES (auth.uid(), artwork_uuid)
  ON CONFLICT (user_id, artwork_id) DO NOTHING;
  GET DIAGNOSTICS _inserted = ROW_COUNT;
  IF _inserted > 0 THEN
    UPDATE public.artworks SET views_count = views_count + 1 WHERE id = artwork_uuid;
  END IF;
  SELECT views_count INTO new_view_count FROM public.artworks WHERE id = artwork_uuid;
  RETURN new_view_count;
END; $$;
REVOKE EXECUTE ON FUNCTION public.increment_artwork_views(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_artwork_views(uuid, uuid) TO authenticated, service_role;

-- 5. is_admin only answers about the caller (or for the server)
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (
      _user_id = auth.uid()
      OR COALESCE(auth.role(), '') = 'service_role'
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
    )
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin');
$$;

-- 6. Pin search path
ALTER FUNCTION public.delete_user_account() SET search_path = '';

-- 7. Payments, payout accounts: server-written only
DROP POLICY IF EXISTS "Clients can create payments for their projects" ON public.payments;
DROP POLICY IF EXISTS "Users can insert their own razorpay account" ON public.razorpay_accounts;
DROP POLICY IF EXISTS "Users can update their own razorpay account" ON public.razorpay_accounts;

-- 8. New milestones start unfunded
CREATE OR REPLACE FUNCTION public.enforce_milestone_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) THEN RETURN NEW; END IF;
  IF NEW.status::text NOT IN ('WAITING_FUNDS', 'LOCKED')
     OR COALESCE(NEW.amount_paid, 0) <> 0
     OR NEW.paid_at IS NOT NULL OR NEW.payment_id IS NOT NULL
     OR NEW.approved_at IS NOT NULL OR NEW.submitted_at IS NOT NULL THEN
    RAISE EXCEPTION 'New milestones must start unfunded' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS enforce_milestone_insert_trigger ON public.project_milestones;
CREATE TRIGGER enforce_milestone_insert_trigger BEFORE INSERT ON public.project_milestones
  FOR EACH ROW EXECUTE FUNCTION public.enforce_milestone_insert();

-- 9. Only client accounts create projects
DROP POLICY IF EXISTS "Clients can create projects" ON public.projects;
DROP POLICY IF EXISTS "Authenticated users can create projects" ON public.projects;
CREATE POLICY "Clients can create projects" ON public.projects FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = client_id AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'client'));

-- 10. Starter artists: max 2 services
CREATE OR REPLACE FUNCTION public.enforce_service_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.subscribers s WHERE s.user_id = NEW.artist_id AND s.is_active
                 AND (s.renew_at IS NULL OR s.renew_at > now()))
     AND (SELECT COUNT(*) FROM public.artist_services WHERE artist_id = NEW.artist_id) >= 2 THEN
    RAISE EXCEPTION 'Starter plan allows up to 2 services. Upgrade to Pro for more.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS enforce_service_limit_trigger ON public.artist_services;
CREATE TRIGGER enforce_service_limit_trigger BEFORE INSERT ON public.artist_services
  FOR EACH ROW EXECUTE FUNCTION public.enforce_service_limit();

-- 11. Tighten open read rules
DROP POLICY IF EXISTS "Anyone can read function mappings" ON public.function_task_mappings;

DROP POLICY IF EXISTS "Users can view artwork views" ON public.artwork_views;
CREATE POLICY "Viewers and artwork owners can see views" ON public.artwork_views FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.artworks a WHERE a.id = artwork_views.artwork_id AND a.artist_id = auth.uid()));

DROP POLICY IF EXISTS "Allow public read of likes" ON public.likes;
CREATE POLICY "Likes on visible artworks are readable" ON public.likes FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.artworks a WHERE a.id = likes.artwork_id AND (a.status = 'public' OR a.artist_id = auth.uid())));

DROP POLICY IF EXISTS "Anyone can view likes" ON public.artwork_likes;
CREATE POLICY "Artwork likes on visible artworks are readable" ON public.artwork_likes FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.artworks a WHERE a.id = artwork_likes.artwork_id AND (a.status = 'public' OR a.artist_id = auth.uid())));

DROP POLICY IF EXISTS "Allow public read of comments" ON public.comments;
CREATE POLICY "Comments on visible artworks are readable" ON public.comments FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.artworks a WHERE a.id = comments.artwork_id AND (a.status = 'public' OR a.artist_id = auth.uid())));

DROP POLICY IF EXISTS "Public can view feedback" ON public.artwork_feedback;
CREATE POLICY "Feedback on visible artworks is readable" ON public.artwork_feedback FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.artworks a WHERE a.id = artwork_feedback.artwork_id AND (a.status = 'public' OR a.artist_id = auth.uid())));

-- 12. Storage
DROP POLICY IF EXISTS "Users can upload message attachments" ON storage.objects;
CREATE POLICY "Users can upload message attachments" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'media' AND (storage.foldername(name))[1] = 'message-attachments' AND (storage.foldername(name))[2] = (auth.uid())::text);

DROP POLICY IF EXISTS "Project participants can view submission files" ON storage.objects;
CREATE POLICY "Project participants can view submission files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'milestone-submissions' AND (
    EXISTS (SELECT 1 FROM public.projects p WHERE (p.id)::text = (storage.foldername(objects.name))[2] AND (p.client_id = auth.uid() OR p.artist_id = auth.uid()))
    OR public.is_admin(auth.uid())));
