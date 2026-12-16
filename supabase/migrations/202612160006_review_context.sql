-- Extend only the detail result, retaining the existing session and GitHub checks.
do $$
declare
 src text:=pg_get_functiondef('pudding.moderate(text,uuid,integer)'::regprocedure);
 anchor text:=$a$'longest',p.longest)$a$;
begin
 if strpos(src,anchor)=0 then raise exception 'unexpected moderation definition'; end if;
 execute replace(src,anchor,$b$'longest',p.longest,
   'prior',(select count(*) from pudding.games h where h.player=g.player and h.played_at<g.played_at
     and h.review is not null and h.review not in ('no_ticket','incomplete')),
   'peers',(select jsonb_build_object('games',count(*),'players',count(distinct h.player),
      'rate',percentile_cont(0.5) within group(order by h.perfect*100.0/nullif(h.floors,0)))
     from pudding.games h where h.player<>g.player and h.floors>=20 and h.review is null))$b$);
end $$;
