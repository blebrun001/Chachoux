create schema carnet;
revoke all on schema carnet from public,anon,authenticated;
grant usage on schema carnet to authenticated;

create table carnet.families(
 id uuid primary key default gen_random_uuid(),
 settings jsonb not null default '{"ml":120,"min":null,"max":null,"hours":null}',
 revision bigint not null default 1,
 invitation bytea, expires timestamptz
);
create table carnet.members(
 uid uuid primary key references auth.users on delete cascade,
 family uuid not null references carnet.families on delete cascade,
 slot int not null check(slot in (1,2)),
 label text not null check(length(trim(label)) between 1 and 32),
 unique(family,slot)
);
create table carnet.events(
 family uuid not null references carnet.families on delete cascade,
 id uuid not null, author uuid not null, version int not null,
 body jsonb, operation uuid not null,
 primary key(family,id),
 check(body is null or (jsonb_typeof(body)='object' and octet_length(body::text)<8192))
);
create table carnet.snapshots(
 family uuid references carnet.families on delete cascade,
 day date, settings jsonb not null, events jsonb not null,
 primary key(family,day)
);
alter table carnet.families enable row level security;
alter table carnet.members enable row level security;
alter table carnet.events enable row level security;
alter table carnet.snapshots enable row level security;
revoke all on all tables in schema carnet from public,anon,authenticated;

-- The only client entry point. Mutations serialize on one family row.
create function carnet.run(action text, arg jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 f carnet.families;
 e carnet.events;
 code text;
 b jsonb:=arg->'body';
 eid uuid;
 op uuid;
begin
 if u is null or u is distinct from (arg->>'uid')::uuid or not exists
 (select from auth.users where id=u and email_confirmed_at is not null)
 then raise exception 'account'; end if;
 if action='create' then
  insert into carnet.families default values returning * into f;
  insert into carnet.members values(u,f.id,1,trim(arg->>'label'));
  return 'true';
 elsif action='join' then
  update carnet.families set invitation=null,expires=null,revision=revision+1
   where invitation=extensions.digest(upper(trim(arg->>'code')),'sha256') and expires>now()
   returning * into f;
  if not found then raise exception 'invalid_code'; end if;
  insert into carnet.members values(u,f.id,2,trim(arg->>'label'));
  return 'true';
 end if;
 select * into f from carnet.families where id=(select family from carnet.members where uid=u) for update;
 if not found then return 'null'; end if;
 if action='read' then
  if f.id=(arg->>'family')::uuid and f.revision=(arg->>'revision')::bigint then return 'true'; end if;
  return jsonb_build_object('family',f.id,'revision',f.revision,'settings',f.settings,
   'members',(select jsonb_object_agg(uid,label) from carnet.members where family=f.id),
   'events',coalesce((select jsonb_agg(to_jsonb(t)-'family') from carnet.events t where family=f.id and body is not null),'[]'));
 end if;
 if f.id is distinct from (arg->>'family')::uuid then raise exception 'account'; end if;
 if action='invite' then
  if (select count(*) from carnet.members where family=f.id)<>1 then raise exception 'full'; end if;
  code:=upper(encode(extensions.gen_random_bytes(8),'hex'));
  update carnet.families set invitation=extensions.digest(code,'sha256'),expires=now()+interval '24 hours' where id=f.id;
  return to_jsonb(code);
 elsif action='settings' then
  if f.settings is distinct from arg->'before' then raise exception 'conflict'; end if;
  if not coalesce(jsonb_typeof(b->'ml')='number' and (b->>'ml')::int>0 and
    (b->>'min' is null or (jsonb_typeof(b->'min')='number' and (b->>'min')::int>=0)) and
    (b->>'max' is null or (jsonb_typeof(b->'max')='number' and (b->>'max')::int>0)) and
    (b->>'hours' is null or (jsonb_typeof(b->'hours')='number' and (b->>'hours')::int>0)) and
    coalesce((b->>'min')::int<=(b->>'max')::int,true) and octet_length(b::text)<512,false)
    then raise exception 'invalid'; end if;
  update carnet.families set settings=b,revision=revision+1 where id=f.id;
  return 'true';
 elsif action='write' then
  eid:=(arg->>'id')::uuid;
  op:=(arg->>'operation')::uuid;
  select * into e from carnet.events where family=f.id and id=eid;
  if e.operation=op then return 'true'; end if;
  if coalesce(e.version,0) is distinct from (arg->>'version')::int then
   return jsonb_build_object('conflict',to_jsonb(e)-'family');
  end if;
  if b='null' then b:=null;
  elsif not coalesce(isfinite((b->>'at')::timestamptz) and
    case b->>'kind'
    when 'milk' then jsonb_typeof(b->'ml')='number' and (b->>'ml')::int>0
    when 'nappy' then b->'pee'='true' or b->'poo'='true'
    when 'med' then length(trim(b->>'name'))>0 and length(trim(b->>'dose'))>0
    else b->>'kind' in ('vit','bath') end,false)
   then raise exception 'invalid'; end if;
  insert into carnet.events values(f.id,eid,u,1,b,op)
   on conflict(family,id) do update set version=e.version+1,body=b,operation=op;
  update carnet.families set revision=revision+1 where id=f.id;
  return 'true';
 end if;
 raise exception 'unknown';
end $$;
create function public.chachoux(action text,arg jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select carnet.run(action,arg) $$;
revoke all on function public.chachoux, carnet.run from public,anon,authenticated;
grant execute on function public.chachoux,carnet.run to authenticated;

create function carnet.backup() returns void language sql set search_path='' as $$
 delete from carnet.snapshots where day<=current_date-30;
 insert into carnet.snapshots
 select id,current_date,settings,coalesce((select jsonb_agg(to_jsonb(e)) from carnet.events e where family=f.id and body is not null),'[]')
 from carnet.families f on conflict do nothing;
$$;
-- Restore one approved record. Always bump version to protect offline edits.
create function carnet.restore_event(fid uuid,d date,eid uuid) returns void language plpgsql set search_path='' as $$
declare item carnet.events;
begin
 update carnet.families set revision=revision+1 where id=fid;
 select t.* into strict item from carnet.snapshots s cross join lateral
 jsonb_populate_recordset(null::carnet.events,s.events) t where s.family=fid and s.day=d and t.id=eid;
 insert into carnet.events as old values(fid,eid,item.author,item.version+1,item.body,gen_random_uuid())
 on conflict(family,id) do update set body=item.body,version=old.version+1,operation=gen_random_uuid();
end $$;
revoke all on function carnet.backup,carnet.restore_event from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('chachoux-backup','10 2 * * *','select carnet.backup()');
