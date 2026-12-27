-- Run as postgres inside a transaction, then rollback.
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 f uuid; ticket text; ev uuid:=gen_random_uuid(); x jsonb; y jsonb; z jsonb; w jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at) values
  (a,'a@example.test',now()),(b,'b@example.test',now()),(c,'c@example.test',now()),(outsider,'outsider@example.test',now());
 insert into carnet.allowed_emails(email) values ('a@example.test'),('b@example.test'),('c@example.test') on conflict do nothing;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 set local role authenticated;
 begin
  perform public.chachoux('create',jsonb_build_object('uid',outsider,'label','X'));
  raise exception 'unauthorized allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform carnet.run_internal('create',jsonb_build_object('uid',outsider,'label','X'));
  raise exception 'internal bypass';
 exception when insufficient_privilege then null; end;
 reset role;
 x:=jsonb_build_object('uid',a,'label','A');
 y:=jsonb_build_object('uid',b,'label','B');
 z:=jsonb_build_object('uid',c,'label','C');
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 perform public.chachoux('create',x);
 f:=(public.chachoux('read',x)->>'family')::uuid;
 x:=x||jsonb_build_object('family',f);
 ticket:=public.chachoux('invite',x)#>>'{}';
 w:=jsonb_build_object('id',ev,'operation',gen_random_uuid(),'version',0,'body',jsonb_build_object('kind','med','name','Test','dose','test','at',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')));
 perform public.chachoux('write',x||w);
 perform public.chachoux('write',x||w);
 reset role;
 perform carnet.backup();
 perform set_config('request.jwt.claim.sub',b::text,true);
 set local role authenticated;
 perform public.chachoux('join',y||jsonb_build_object('code',ticket));
 if public.chachoux('read',y)#>>'{events,0,author}' is distinct from a::text then raise exception 'share'; end if;
 y:=y||jsonb_build_object('family',f);
 perform public.chachoux('settings',y||jsonb_build_object('before',public.chachoux('read',y)->'settings','body','{"ml":150}'::jsonb));
 w:=w||jsonb_build_object('operation',gen_random_uuid(),'version',1,'body',null);
 if public.chachoux('write',y||w)<>'true' then raise exception 'delete'; end if;
 if not (public.chachoux('write',y||w||jsonb_build_object('operation',gen_random_uuid()))?'conflict') then raise exception 'version'; end if;
 reset role;
 perform carnet.restore_event(f,current_date,ev);
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 begin
  perform public.chachoux('join',z||jsonb_build_object('code',ticket));
  raise exception 'reuse';
 exception when others then if sqlerrm<>'invalid_code' then raise; end if; end;
 perform public.chachoux('create',z);
 if public.chachoux('read',z)->'events'<>'[]' then raise exception 'leak'; end if;
 begin
  perform public.chachoux('write',z||w||jsonb_build_object('family',f));
  raise exception 'cross';
 exception when others then if sqlerrm<>'account' then raise; end if; end;
 begin perform * from carnet.snapshots; raise exception 'backup leaked'; exception when insufficient_privilege then null; end;
 reset role;
 if not exists(select from carnet.events where family=f and id=ev and version=3 and body->>'name'='Test') then raise exception 'restore'; end if;
 if has_function_privilege('anon','public.chachoux(text,jsonb)','execute') then raise exception 'anon'; end if;
end $$;
select 'ok' as tests;
