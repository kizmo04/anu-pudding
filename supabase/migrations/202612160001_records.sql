-- Only RPCs are exposed. The random browser secret is never returned or stored verbatim.
create schema if not exists pudding;
revoke all on schema pudding from public, anon, authenticated;
create table pudding.players (
 id bytea primary key,
 nickname text not null check (nickname ~ '^[가-힣A-Za-z0-9_]{2,12}$'),
 best integer check (best between 0 and 10000)
);
create unique index pudding_name on pudding.players(lower(nickname));
create index pudding_best on pudding.players(best desc, nickname) where best is not null;
create table pudding.games (
 player bytea not null references pudding.players(id) on delete cascade,
 game uuid not null,
 floors integer not null check(floors between 0 and 10000),
 perfect integer not null check(perfect between 0 and floors),
 played_at timestamptz not null,
 primary key(player,game)
);
create index pudding_history on pudding.games(player,played_at desc);
alter table pudding.players enable row level security;
alter table pudding.games enable row level security;
revoke all on all tables in schema pudding from public,anon,authenticated;

-- The dedicated schema is not in PostgREST's exposed schemas. The RPC sets
-- the player hash transaction-locally. Missing identity denies personal access.
grant usage on schema pudding to anon, authenticated;
grant select,insert,update on pudding.players to anon, authenticated;
grant select,insert on pudding.games to anon, authenticated;
create policy leaderboard on pudding.players for select to anon, authenticated using(true);
create policy register on pudding.players for insert to anon, authenticated
 with check (encode(id,'hex')=(select current_setting('pudding.owner',true)));
create policy rename_or_score on pudding.players for update to anon, authenticated
 using (encode(id,'hex')=(select current_setting('pudding.owner',true)))
 with check (encode(id,'hex')=(select current_setting('pudding.owner',true)));
create policy personal_history on pudding.games for select to anon, authenticated
 using (encode(player,'hex')=(select current_setting('pudding.owner',true)));
create policy personal_score on pudding.games for insert to anon, authenticated
 with check (encode(player,'hex')=(select current_setting('pudding.owner',true)));

create function public.anu_records(action text, secret text default null, name text default null,
 games jsonb default '[]', page integer default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 owner_id bytea;
 result jsonb;
begin
 if page is null or page<0 or page>100000 then raise exception 'invalid_page'; end if;
 if secret is not null then
   if secret !~ '^[0-9a-f]{64}$' then raise exception 'invalid_player'; end if;
   owner_id:=sha256(convert_to(secret,'UTF8'));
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
 if action='save' then
   if jsonb_array_length(games)>50 then raise exception 'batch_too_large'; end if;
   insert into pudding.games(player,game,floors,perfect,played_at)
   select owner_id,x.id,x.floors,x.perfect,least(x.played,now())
   from jsonb_to_recordset(games) x(id uuid,floors integer,perfect integer,played timestamptz)
   on conflict(player,game) do nothing;
   update pudding.players set best=greatest(best,(select max(floors) from pudding.games where player=owner_id))
   where id=owner_id;
   return 'true'::jsonb;
 end if;
 if action='history' then
   select coalesce(jsonb_agg(r),'[]') into result from (
    select game as id,floors,perfect,played_at as played from pudding.games where player=owner_id
    order by played_at desc,game limit 21 offset page*20
   ) r;
   return result;
 end if;
 raise exception 'unknown_action';
end $$;
revoke all on function public.anu_records(text,text,text,jsonb,integer) from public;
grant execute on function public.anu_records(text,text,text,jsonb,integer) to anon,authenticated;
