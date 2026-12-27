create function public.restrict_signup(event jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when exists (
  select 1 from carnet.allowed_emails where email=lower(trim(event->'user'->>'email'))
 ) then '{}'::jsonb else jsonb_build_object('error',jsonb_build_object(
  'http_code',403,'message','Inscription non autorisée'
 )) end
$$;
revoke all on function public.restrict_signup(jsonb) from public, anon, authenticated;
grant execute on function public.restrict_signup(jsonb) to supabase_auth_admin;
