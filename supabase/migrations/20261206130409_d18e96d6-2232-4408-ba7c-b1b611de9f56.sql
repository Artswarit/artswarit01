CREATE OR REPLACE FUNCTION public.get_my_profile_settings()
RETURNS TABLE (
  id uuid, email text, full_name text, avatar_url text, role text,
  bio text, location text, website text, social_links jsonb,
  is_verified boolean, created_at timestamptz, updated_at timestamptz,
  account_status text, tags text[], portfolio_url text,
  experience_years integer, hourly_rate numeric, cover_url text,
  country text, city text, currency text, timezone text, language text,
  show_activity_stats boolean, show_last_active boolean,
  profile_visibility boolean, email_notifications boolean,
  in_app_notifications boolean, project_update_notifications boolean,
  message_notifications boolean, last_active_at timestamptz,
  recovery_phone text, has_recovery_codes boolean,
  avg_response_hours integer, is_on_vacation boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p.id, p.email, p.full_name, p.avatar_url, p.role,
    p.bio, p.location, p.website, p.social_links,
    p.is_verified, p.created_at, p.updated_at,
    p.account_status, p.tags, p.portfolio_url,
    p.experience_years, p.hourly_rate, p.cover_url,
    p.country, p.city, p.currency, p.timezone, p.language,
    p.show_activity_stats, p.show_last_active,
    p.profile_visibility, p.email_notifications,
    p.in_app_notifications, p.project_update_notifications,
    p.message_notifications, p.last_active_at,
    p.recovery_phone, (p.recovery_codes_hash IS NOT NULL AND p.recovery_codes_hash <> ''),
    p.avg_response_hours, p.is_on_vacation
  FROM public.profiles AS p
  WHERE auth.uid() IS NOT NULL AND p.id = auth.uid();
$function$;
REVOKE ALL ON FUNCTION public.get_my_profile_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile_settings() TO authenticated, service_role;
COMMENT ON FUNCTION public.get_my_profile_settings() IS
  'Owner-only settings read, independent of profile column grants. Never returns stored recovery codes. No caller-supplied user ID.';