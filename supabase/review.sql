-- Admin only. Inspect pending games, then replace NULL below with one
-- confirmed game's UUID and run the block to restore both leaderboard entries.
select game, played_at, floors, perfect, streak, review, elapsed_ms
from pudding.games where review is not null order by played_at desc;

do $$
declare target uuid:=null; owner_id bytea;
begin
 if target is null then return; end if;
 select player into strict owner_id from pudding.games where game=target and review is not null;
 perform 1 from pudding.players where id=owner_id for update;
 update pudding.games set review=null,excluded_at=null where player=owner_id and game=target;
 update pudding.players set (best,longest)=(select max(floors),max(streak) from pudding.games
   where player=owner_id and review is null) where id=owner_id;
end $$;
