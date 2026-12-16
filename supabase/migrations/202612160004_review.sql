-- Short-lived, player-bound, single-use tickets. Unfinished games expire.
create table pudding.starts(
 player bytea references pudding.players(id) on delete cascade,
 game uuid, ticket uuid not null default gen_random_uuid(),
 seed integer not null check(seed between 1 and 2147483646),
 started timestamptz not null default now(), primary key(player,game)
);
create index starts_expiry on pudding.starts(started);
alter table pudding.starts enable row level security;
grant select,insert,delete on pudding.starts to anon,authenticated;
create policy own_starts on pudding.starts for all to anon,authenticated
 using(encode(player,'hex')=(select current_setting('pudding.owner',true)))
 with check(encode(player,'hex')=(select current_setting('pudding.owner',true)));

alter table pudding.games add column review text, add column moves jsonb,
 add column seed integer, add column elapsed_ms bigint;
-- Historical outliers lack replay evidence. Keep every game in personal history.
update pudding.games set review='legacy_outlier' where floors>=1000 or streak>=60;
update pudding.players p set (best,longest)=
 (select max(floors),max(streak) from pudding.games where player=p.id and review is null);

-- Replay normalized landings with the same rules as game.js. Return a private
-- reason for manual review, never an accusation or an automatic ban.
create function pudding.check_round(moves jsonb,seed bigint,elapsed bigint,
 floors int,perfect int,longest int) returns text language plpgsql immutable
 security invoker set search_path='' as $$
declare
 m jsonb; n int:=0; hits int:=0; run int:=0; peak int:=0; combo int:=0;
 shield boolean:=false; mag int:=-10; slow int:=-7; hit boolean;
 ms bigint; total bigint:=0; last_ms bigint; periodic int:=0; precise int:=0;
 x float8; prev float8:=0; scale float8; dx float8; limit_x float8;
 lean float8:=0; tilt float8; flavor int; plain float8; roll float8;
begin
 if seed is null or elapsed is null then return 'no_ticket'; end if;
 if jsonb_typeof(moves) is distinct from 'array' or jsonb_array_length(moves)<>floors
    or longest is null then return 'incomplete'; end if;
 for m in select value from jsonb_array_elements(moves) loop
  if jsonb_array_length(m)<>6 or m @> '[null]' or m->>3 not in ('0','1') or m->>4 not in ('0','1') then return 'input'; end if;
  ms:=(m->>0)::bigint; x:=(m->>1)::float8; scale:=(m->>2)::float8;
  if ms not between 0 and 86400000 or (m->>5)::float8 not between 116 and 187 or abs(x)>(m->>5)::float8+.001 or scale not between 0.62 and 1 then return 'bounds'; end if;
  total:=total+ms;
  seed:=seed*16807%2147483647;
  roll:=seed/2147483647.0::float8;
  plain:=case when n<10 then .5 when n<20 then .6 else .7 end;
  flavor:=case when n=0 then 0 when roll<plain then 5 else floor((roll-plain)*5/(1-plain))::int end;
  if m->>4='1' then
   if n-slow<7 then return 'cooldown'; end if;
   slow:=n;
  end if;
  dx:=(x-prev)/scale;
  if m->>3='1' then
   if n-mag<10 then return 'cooldown'; end if;
   mag:=n; dx:=0;
  else
   -- Even at peak wind and maximum variation, the piece starts at an edge.
   if acos(least(1,greatest(-1,x*(case when n%2=0 then -1 else 1 end)/(m->>5)::float8)))
      > (ms+2)*least(3.95,1.52+.13*n)*2.15/1000 then return 'motion'; end if;
   if flavor=1 then dx:=dx/2; end if;
   periodic:=case when abs(ms-last_ms)<=2 then periodic+1 else 0 end;
   last_ms:=ms;
   precise:=case when abs(dx)<1 then precise+1 else 0 end;
   if periodic>=15 or precise>=15 then return 'pattern'; end if;
  end if;
  limit_x:=case when n=0 then 100 else 68-least(18,greatest(0,n-5)*.9) end;
  hit:=abs(dx)<case when flavor=0 then 28 else 14 end;
  tilt:=case when n=0 or hit then lean*.42 else lean*.84+dx/limit_x end;
  if abs(dx)>limit_x or (n>=3 and abs(tilt)>=1.48) then
   if not (abs(dx)>limit_x and flavor=4 and abs(dx)<=105) and run<10 then
    if not shield then return 'landing'; end if;
    shield:=false;
   end if;
   hit:=false; tilt:=lean*.42;
  elsif not hit then prev:=prev+dx*scale;
  end if;
  lean:=greatest(-1.45,least(1.45,tilt));
  if hit then
   hits:=hits+1; run:=run+1; peak:=greatest(peak,run);
   combo:=combo+case when flavor=3 then 2 else 1 end;
   if combo%3 < (case when flavor=3 then 2 else 1 end) then shield:=true; end if;
  else run:=0; combo:=0;
  end if;
  n:=n+1;
 end loop;
 if hits<>perfect or peak<>longest then return 'score'; end if;
 if elapsed+1500<total+greatest(0,n-1)*580 then return 'duration'; end if;
 if peak>=60 or (n>=60 and hits>=.95*n) then return 'accuracy'; end if;
 return null;
exception when data_exception then return 'input';
end $$;
revoke all on function pudding.check_round(jsonb,bigint,bigint,int,int,int) from public;
grant execute on function pudding.check_round(jsonb,bigint,bigint,int,int,int) to anon,authenticated;
create or replace function public.anu_records(action text, secret text default null, name text default null,
 games jsonb default '[]', page integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 owner_id bytea;
 result jsonb; x record; initial integer; elapsed bigint; reason text;
begin
 if page is null or page<0 or page>100000 then raise exception 'invalid_page'; end if;
 if secret is not null then
   if secret !~ '^[0-9a-f]{64}$' then raise exception 'invalid_player'; end if;
   owner_id:=sha256(convert_to(secret,'UTF8'));
 end if;
 if action='streaks' then
   select coalesce(jsonb_agg(r),'[]') into result from (
    select rank() over(order by longest desc) as place,nickname,longest as best,id=owner_id as mine
    from pudding.players where longest is not null order by longest desc,nickname limit 21 offset page*20
   ) r;
   return result;
 end if;
 if action='ranking' then
   select coalesce(jsonb_agg(r),'[]') into result from (
    select rank() over(order by best desc) as place,nickname,best,id=owner_id as mine
    from pudding.players where best is not null order by best desc,nickname limit 21 offset page*20
   ) r;
   return result;
 end if;
 if owner_id is null then raise exception 'missing_player'; end if;
 perform set_config('pudding.owner',encode(owner_id,'hex'),true);
 if action='name' then
   insert into pudding.players(id,nickname) values(owner_id,name)
   on conflict(id) do update set nickname=excluded.nickname;
   return to_jsonb(name);
 end if;
 if action='begin' then
   delete from pudding.starts where player=owner_id and started<now()-interval '1 day';
   insert into pudding.starts(player,game,seed)
    values(owner_id,(games->0->>'id')::uuid,(games->0->>'seed')::int)
    returning to_jsonb(ticket) into result;
   return result;
 end if;
 if action='save' then
   if jsonb_array_length(games)>50 then raise exception 'batch_too_large'; end if;
   perform 1 from pudding.players where id=owner_id for update;
   result:='{}';
   for x in select * from jsonb_to_recordset(games) as g(id uuid,floors int,perfect int,
     streak int,played timestamptz,moves jsonb,ticket uuid) loop
    delete from pudding.starts where player=owner_id and game=x.id and ticket=x.ticket
      and started>=now()-interval '1 day'
      returning seed, floor(extract(epoch from (now()-started))*1000)::bigint into initial,elapsed;
    if initial is null or pg_column_size(x.moves)>1000000 then x.moves:=null; end if;
    reason:=pudding.check_round(x.moves,initial,elapsed,x.floors,x.perfect,x.streak);
    if reason is null and x.floors>=500 and x.floors>5*greatest(1,(select best from pudding.players where id=owner_id))
      then reason:='jump'; end if;
    insert into pudding.games(player,game,floors,perfect,streak,played_at,review,moves,seed,elapsed_ms)
     values(owner_id,x.id,x.floors,x.perfect,x.streak,least(x.played,now()),reason,x.moves,initial,elapsed)
     on conflict(player,game) do nothing;
    select result||jsonb_build_object(x.id,review is not null) into result
     from pudding.games where player=owner_id and game=x.id;
   end loop;
   update pudding.players set (best,longest)=(select max(floors),max(streak) from pudding.games
     where player=owner_id and review is null) where id=owner_id;
   return result;
 end if;
 if action='history' then
   select coalesce(jsonb_agg(r),'[]') into result from (
    select game as id,floors,perfect,streak,review is not null as review,played_at as played from pudding.games where player=owner_id
    order by played_at desc,game limit 21 offset page*20
   ) r;
   return result;
 end if;
 raise exception 'unknown_action';
end $$;
revoke all on function public.anu_records(text,text,text,jsonb,integer) from public;
grant execute on function public.anu_records(text,text,text,jsonb,integer) to anon,authenticated;
