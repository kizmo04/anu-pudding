-- Short-lived rooms. All transitions lock one row. Realtime carries only refresh hints.
create table pudding.rooms (
 code text primary key check (code ~ '^[A-F0-9]{8}$'),
 state jsonb not null,
 expires timestamptz not null default (now()+interval '30 minutes')
);
create index rooms_expiry on pudding.rooms(expires);
alter table pudding.rooms enable row level security;
grant select,insert,update,delete on pudding.rooms to anon,authenticated;
create policy room_read on pudding.rooms for select to anon,authenticated
 using(code=(select current_setting('pudding.code',true)) or expires<now());
create policy room_write on pudding.rooms for update to anon,authenticated
 using(code=(select current_setting('pudding.code',true)))
 with check(code=(select current_setting('pudding.code',true)));
create policy room_create on pudding.rooms for insert to anon,authenticated
 with check(code=(select current_setting('pudding.code',true)));
create policy room_clean on pudding.rooms for delete to anon,authenticated using(expires<now());

create function public.anu_battle(action text,secret text,room text default '',target text default '',score integer default 0,streak integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 player_name text;
 me text;
 s jsonb;
 a jsonb;
 b jsonb;
 now_ms bigint;
 k text;
 alive integer;
 msg text;
begin
 if secret is null or secret !~ '^[0-9a-f]{64}$' then raise exception 'need_name'; end if;
 select nickname into player_name from pudding.players where id=sha256(convert_to(secret,'UTF8'));
 if not found then raise exception 'need_name'; end if;
 if action='create' then
  delete from pudding.rooms where expires<now();
  room:=upper(left(gen_random_uuid()::text,8));
 end if;
 if room is null or room !~ '^[A-F0-9]{8}$' then raise exception 'bad_room'; end if;
 perform set_config('pudding.code',room,true);
 me:=left(encode(sha256(convert_to(room||secret,'UTF8')),'hex'),20);
 if action='create' then
  s:=jsonb_build_object('code',room,'topic',gen_random_uuid(),'host',me,'phase','lobby','players','{}'::jsonb,'rev',0);
  insert into pudding.rooms(code,state) values(room,s);
 else
  select state into s from pudding.rooms where code=room and expires>now() for update;
  if not found then raise exception 'bad_room'; end if;
 end if;
 now_ms:=floor(extract(epoch from clock_timestamp())*1000);
 if action not in ('create','join') and not ((s->'players') ? me) then raise exception 'not_member'; end if;
 for k,b in select * from jsonb_each(s->'players') loop
  if now_ms-(b->>'seen')::bigint>30000 then
   if s->>'phase'='lobby' then s:=s #- array['players',k];
   elsif s->>'phase'='play' then s:=jsonb_set(s,array['players',k,'out'],'true');end if;
  end if;
 end loop;
 a:=s->'players'->me;
 if action in ('create','join') and a is null then
  if s->>'phase'<>'lobby' then raise exception 'started'; end if;
  if (select count(*) from jsonb_object_keys(s->'players'))>=6 then raise exception 'full_room'; end if;
  a:=jsonb_build_object('name',player_name,'score',0,'streak',0,'out',false,'ward',false,'attack',0,'defend',0,'wind',0);
 end if;
 if a is null then raise exception 'bad_room'; end if;
 if action='leave' and s->>'phase'='lobby' then
  s:=s #- array['players',me];
 else
  if action='start' and s->>'phase'='lobby' then
   if s->>'host'<>me or (select count(*) from jsonb_object_keys(s->'players'))<2 then raise exception 'need_two'; end if;
   s:=s||jsonb_build_object('phase','play','start',now_ms+3000,'end',now_ms+93000);
  end if;
  if s->>'phase'='play' and not (a->>'out')::boolean and now_ms<(s->>'end')::bigint then
   if action in ('leave','out') then a:=a||'{"out":true}'::jsonb;
   elsif now_ms>=(s->>'start')::bigint then
    if action='score' and score>(a->>'score')::int and score<=2+floor((now_ms-(s->>'start')::bigint)/600) and streak between 0 and score then
     a:=a||jsonb_build_object('score',score,'streak',streak);
    elsif action='ward' and (a->>'score')::int >= (a->>'defend')::int and not (a->>'ward')::boolean then
     a:=a||jsonb_build_object('ward',true,'defend',(a->>'score')::int+5);
     msg:=player_name||' · 방어막!';
    elsif action='wind' and (a->>'score')::int >= (a->>'attack')::int then
     b:=s->'players'->target;
     if b is null or target=me or (b->>'out')::boolean then raise exception 'bad_target'; end if;
     a:=a||jsonb_build_object('attack',(a->>'score')::int+4);
     if (b->>'streak')::int>=10 then raise exception 'immune'; end if;
     if (b->>'ward')::boolean then
      b:=b||'{"ward":false}'::jsonb;
      msg:=(b->>'name')||' · 공격 방어!';
     else
      b:=b||jsonb_build_object('wind',now_ms+4000);
      msg:=player_name||' → '||(b->>'name')||' 회오리!';
     end if;
     s:=jsonb_set(s,array['players',target],b);
    end if;
   end if;
  end if;
  s:=jsonb_set(s,array['players',me],a||jsonb_build_object('seen',now_ms));
 end if;
 if s->>'phase'='lobby' and not ((s->'players') ? (s->>'host')) then
  select key into k from jsonb_each(s->'players') order by key limit 1;
  s:=s||jsonb_build_object('host',k);
 end if;
 if s->>'phase'='play' then
  select count(*) into alive from jsonb_each(s->'players') where not (value->>'out')::boolean;
  if alive<=1 or now_ms>=(s->>'end')::bigint then
   s:=s||jsonb_build_object('phase','done');
  end if;
 end if;
 if msg is not null then s:=s||jsonb_build_object('msg',msg,'at',now_ms); end if;
 s:=s||jsonb_build_object('rev',(s->>'rev')::int+1);
 update pudding.rooms set state=s where code=room;
 return s||jsonb_build_object('me',me,'now',now_ms);
end $$;
revoke all on function public.anu_battle(text,text,text,text,integer,integer) from public;
grant execute on function public.anu_battle(text,text,text,text,integer,integer) to anon,authenticated;
