begin;
do $test$
declare s uuid:=gen_random_uuid(); t uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(s),(t);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',s::text,true);
 insert into public.ec_profiles(user_id,role,full_name,target_exam) values(s,'student','Synthetic','oge');
 update public.ec_profiles set target_exam='ege',full_name='Synthetic updated',role='student' where user_id=s;
 if (select target_exam from public.ec_profiles where user_id=s) is distinct from 'ege' then raise exception 'Exam change failed';end if;
 begin update public.ec_profiles set role='teacher' where user_id=s;raise exception 'Role change unexpectedly allowed';exception when insufficient_privilege then null;end;
 begin insert into public.ec_profiles(user_id,role,full_name,target_exam) values(s,'teacher','Synthetic','oge') on conflict(user_id) do update set role=excluded.role;raise exception 'Upsert role change unexpectedly allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',t::text,true);
 insert into public.ec_profiles(user_id,role,full_name,target_exam) values(t,'teacher','Synthetic','oge');
 begin update public.ec_profiles set role='student' where user_id=t;raise exception 'Teacher role change unexpectedly allowed';exception when insufficient_privilege then null;end;
 if (select role from public.ec_profiles where user_id=t) is distinct from 'teacher' then raise exception 'Teacher role invalid';end if;
 reset role;
end $test$;
rollback;
select 'registration_role_immutable_exam_change_ok_rolled_back' as result;