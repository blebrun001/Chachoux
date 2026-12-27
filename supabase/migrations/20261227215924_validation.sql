-- Keep malformed JSON from breaking the other parent's display.
create function carnet.validate_event() returns trigger language plpgsql set search_path='' as $$
declare b jsonb:=new.body;
begin
 if b is null then return new; end if;
 if b->>'at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?Z$'
 or (b->>'at')::timestamptz>now()+interval '5 minutes'
 or exists(
 select from jsonb_each(b) as pair(k,v)
 where k not in ('at','kind','name','dose','note','size','texture','pee','poo','ml')
 or jsonb_typeof(v)<>case when k in ('pee','poo') then 'boolean' when k='ml' then 'number' else 'string' end
 or length(v::text)>2048)
 then raise exception 'invalid'; end if;
 return new;
end $$;
revoke all on function carnet.validate_event from public,anon,authenticated;
create trigger validate_event before insert or update on carnet.events for each row execute function carnet.validate_event();
