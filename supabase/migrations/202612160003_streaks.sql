alter table pudding.games add column streak integer check(streak between 0 and perfect);
alter table pudding.players add column longest integer;
create index pudding_streak on pudding.players(longest desc,nickname) where longest is not null;
create or replace function public.anu_records(action text, secret text default null, name text default null,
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
 if action='save' then
   if jsonb_array_length(games)>50 then raise exception 'batch_too_large'; end if;
   insert into pudding.games(player,game,floors,perfect,streak,played_at)
   select owner_id,x.id,x.floors,x.perfect,x.streak,least(x.played,now())
   from jsonb_to_recordset(games) x(id uuid,floors integer,perfect integer,streak integer,played timestamptz)
   on conflict(player,game) do nothing;
   update pudding.players set longest=greatest(longest,(select max(streak) from pudding.games where player=owner_id)),best=greatest(best,(select max(floors) from pudding.games where player=owner_id))
   where id=owner_id;
   return 'true'::jsonb;
 end if;
 if action='history' then
   select coalesce(jsonb_agg(r),'[]') into result from (
    select game as id,floors,perfect,streak,played_at as played from pudding.games where player=owner_id
    order by played_at desc,game limit 21 offset page*20
   ) r;
   return result;
 end if;
 raise exception 'unknown_action';
end $$;
revoke all on function public.anu_records(text,text,text,jsonb,integer) from public;
grant execute on function public.anu_records(text,text,text,jsonb,integer) to anon,authenticated;
