-- Run as postgres inside a transaction, then rollback.
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); f uuid; x jsonb; y jsonb;
begin
 insert into carnet.allowed_emails(email) values('auto-a@example.test'),('auto-b@example.test');
 insert into auth.users(id,email,email_confirmed_at) values
  (a,'auto-a@example.test',now()),(b,'auto-b@example.test',now());
 insert into carnet.families default values returning id into f;
 insert into carnet.assigned_members values
  ('auto-a@example.test',f,1,'A'),('auto-b@example.test',f,2,'B');
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 x:=public.chachoux('read',jsonb_build_object('uid',a));
 if x->>'family'<>f::text then raise exception 'first assignment'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 y:=public.chachoux('read',jsonb_build_object('uid',b));
 if y->>'family'<>f::text or not (y->'members' ? a::text and y->'members' ? b::text)
 then raise exception 'second assignment'; end if;
 perform public.chachoux('read',jsonb_build_object('uid',b));
 reset role;
 if (select count(*) from carnet.members where family=f)<>2 or
    (select revision from carnet.families where id=f)<>3
 then raise exception 'repeat assignment'; end if;
end $$;
select 'ok' as tests;
