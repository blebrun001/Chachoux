create table carnet.assigned_members (
 email text primary key references carnet.allowed_emails(email) on delete cascade,
 family uuid not null references carnet.families(id) on delete cascade,
 slot integer not null check (slot in (1,2)),
 label text not null check(length(trim(label)) between 1 and 32),
 unique(family,slot)
);
alter table carnet.assigned_members enable row level security;
revoke all on carnet.assigned_members from public,anon,authenticated;

create or replace function carnet.run(action text, arg jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 assignment carnet.assigned_members;
begin
 if u is null or u is distinct from (arg->>'uid')::uuid or not exists (
  select 1 from auth.users au join carnet.allowed_emails a on a.email=lower(au.email)
  where au.id=u and au.email_confirmed_at is not null
 ) then raise exception 'account' using errcode='42501'; end if;
 if action='read' and not exists(select 1 from carnet.members where uid=u) then
  select am.* into assignment from auth.users au
  join carnet.assigned_members am on am.email=lower(au.email) where au.id=u;
  if found then
   perform 1 from carnet.families where id=assignment.family for update;
   insert into carnet.members(uid,family,slot,label)
   values(u,assignment.family,assignment.slot,assignment.label) on conflict(uid) do nothing;
   if found then update carnet.families set revision=revision+1 where id=assignment.family; end if;
  end if;
 end if;
 return carnet.run_internal(action,arg);
end $$;
