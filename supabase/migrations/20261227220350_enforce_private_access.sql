alter function carnet.run(text,jsonb) rename to run_internal;
revoke all on function carnet.run_internal(text,jsonb) from public, anon, authenticated;
create function carnet.run(action text, arg jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not exists (select 1 from auth.users u join carnet.allowed_emails a on a.email=lower(u.email)
                where u.id=auth.uid() and u.email_confirmed_at is not null)
 then raise exception 'account' using errcode='42501'; end if;
 return carnet.run_internal(action,arg);
end $$;
revoke all on function carnet.run(text,jsonb) from public,anon,authenticated;
grant execute on function carnet.run(text,jsonb) to authenticated;
