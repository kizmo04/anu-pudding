begin;
set local role anon;
do $$
declare s text:=encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex'); id uuid:=gen_random_uuid(); a jsonb; b jsonb; t jsonb;
begin
 perform public.anu_records('name',s,'QA'||left(s,9));
 t:=public.anu_records('begin',s,games=>jsonb_build_array(jsonb_build_object('id',id,'seed',1)));
 a:=jsonb_build_array(jsonb_build_object('id',id,'ticket',t,'floors',1,'perfect',1,'streak',1,'moves','[[0,-116,0.6203208556149733,1,0,116]]'::jsonb));
 b:=public.anu_records('save',s,games=>a);
 if b->>id::text is distinct from 'false' or public.anu_records('save',s,games=>a)<>b then raise exception 'save %',b; end if;
 id:=gen_random_uuid();
 b:=public.anu_records('save',s,games=>jsonb_set(a,'{0,id}',to_jsonb(id)));
 if b->>id::text is distinct from 'true' then raise exception 'unsigned'; end if;
end $$;
reset role;
do $$
begin
 if pudding.check_round('[[900,4,1,0,0,187]]',1,2000,1,0,0) is distinct from 'score'
 or pudding.check_round('[[5000,4,1,0,0,187]]',1,2000,1,1,1) is distinct from 'duration'
 or pudding.check_round('[[0,-116,0.7,1,0,116],[0,116,0.7,1,0,116]]',1,3000,2,2,2) is distinct from 'cooldown'
 or pudding.check_round((select jsonb_agg(jsonb_build_array(900,i%2*4,1,0,0,187)) from generate_series(1,18)i),1,40000,18,18,18) is distinct from 'pattern'
 then raise exception 'review validation failed'; end if;
end $$;

rollback;
