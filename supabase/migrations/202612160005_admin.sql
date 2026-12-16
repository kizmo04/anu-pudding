alter table pudding.games add column excluded_at timestamptz;
create table pudding.decisions(
  player bytea not null, game uuid not null, reviewer uuid not null,
  decided_at timestamptz not null default now(), decision text not null, reason text not null,
  foreign key(player,game) references pudding.games(player,game)
);
alter table pudding.decisions enable row level security;
revoke all on pudding.decisions from public,anon,authenticated;

-- Only the private function crosses the personal-history RLS boundary.
create function pudding.moderate(op text, target uuid, offset_page integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 result jsonb; owner_key bytea; reason text; excluded timestamptz;
begin
 if not coalesce(auth.jwt()->'amr' @> '[{"method":"oauth"}]',false)
 or not exists(select from auth.identities i join auth.sessions s on s.user_id=i.user_id
    where i.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
    and i.provider='github' and i.provider_id='23042971')
 or exists(select from auth.identities where user_id=auth.uid() and provider not in ('github','email'))
 then raise insufficient_privilege; end if;
 if offset_page is null or offset_page not between 0 and 100000 then raise exception 'invalid_page'; end if;
 if op in ('pending','excluded') then
  select jsonb_build_object('players',(select count(*) from pudding.players),'games',count(*),
    'pending',count(*) filter(where review is not null and excluded_at is null),
    'excluded',count(excluded_at),'best',max(floors) filter(where review is null),
    'average',round(avg(floors) filter(where review is null),1)) into result from pudding.games;
  return result||jsonb_build_object('rows',coalesce((select jsonb_agg(r) from (
    select nickname,game,played_at,floors,perfect,streak,review,elapsed_ms,excluded_at
    from pudding.games g join pudding.players p on p.id=g.player
    where review is not null and (excluded_at is not null)=(op='excluded')
    order by played_at desc,game limit 20 offset offset_page*20) r),'[]'));
 end if;
 if op='detail' then
  select jsonb_build_object('moves',moves,'seed',seed,'plays',(select count(*) from pudding.games h where h.player=g.player),
   'best',p.best,'longest',p.longest) into strict result from pudding.games g join pudding.players p on p.id=g.player
   where game=target and review is not null;
  return result;
 end if;
 if op in ('approve','exclude','restore') then
  select player into strict owner_key from pudding.games where game=target;
  perform 1 from pudding.players where id=owner_key for update;
  select review,excluded_at into strict reason,excluded from pudding.games
   where game=target and player=owner_key and review is not null for update;
  if (excluded is not null)<>(op='restore') then raise exception 'stale_review'; end if;
  insert into pudding.decisions(player,game,reviewer,decision,reason) values(owner_key,target,auth.uid(),op,reason);
  update pudding.games set review=case when op='exclude' then reason end,
    excluded_at=case when op='exclude' then now() end where player=owner_key and game=target;
  update pudding.players set (best,longest)=(select max(floors),max(streak) from pudding.games
    where player=owner_key and review is null) where id=owner_key;
  return 'true';
 end if;
 raise exception 'invalid_action';
end $$;
revoke all on function pudding.moderate(text,uuid,integer) from public,anon;
grant execute on function pudding.moderate(text,uuid,integer) to authenticated;
create function public.anu_admin(op text,target uuid default null,offset_page integer default 0)
returns jsonb language sql security invoker set search_path='' as $$
 select pudding.moderate(op,target,offset_page);
$$;
revoke all on function public.anu_admin(text,uuid,integer) from public,anon;
grant execute on function public.anu_admin(text,uuid,integer) to authenticated;

do $$
declare src text:=pg_get_functiondef('public.anu_records(text,text,text,jsonb,integer)'::regprocedure);
begin
 if strpos(src,'review is not null as review')=0 then raise exception 'unexpected history definition'; end if;
 execute replace(src,'review is not null as review','review is not null as review,excluded_at is not null as excluded');
end $$;
