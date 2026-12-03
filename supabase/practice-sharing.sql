create table public.ec_practice_sharing(
 teacher_id uuid not null, student_id uuid not null, exam_type text not null,
 scope text not null check(scope in ('summary','all')),
 updated_at timestamptz not null default now(),
 primary key(teacher_id,student_id,exam_type),
 foreign key(teacher_id,student_id,exam_type) references public.ec_teacher_links(teacher_id,student_id,exam_type) on delete cascade
);
alter table public.ec_practice_sharing enable row level security;
revoke all on public.ec_practice_sharing from public,anon,authenticated;
grant select,insert,delete on public.ec_practice_sharing to authenticated;
grant update(scope,updated_at) on public.ec_practice_sharing to authenticated;
create policy ec_share_read on public.ec_practice_sharing for select to authenticated using(student_id=(select auth.uid()) or teacher_id=(select auth.uid()));
create policy ec_share_insert on public.ec_practice_sharing for insert to authenticated with check(student_id=(select auth.uid()) and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_practice_sharing.teacher_id and l.student_id=ec_practice_sharing.student_id and l.exam_type=ec_practice_sharing.exam_type and l.status='accepted'));
create policy ec_share_update on public.ec_practice_sharing for update to authenticated using(student_id=(select auth.uid())) with check(student_id=(select auth.uid()) and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_practice_sharing.teacher_id and l.student_id=ec_practice_sharing.student_id and l.exam_type=ec_practice_sharing.exam_type and l.status='accepted'));
create policy ec_share_delete on public.ec_practice_sharing for delete to authenticated using(student_id=(select auth.uid()));
create table public.ec_practice_events(
 student_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 exam_type text not null check(exam_type in ('oge','ege')),
 event_id text not null check(char_length(event_id) between 1 and 220),
 question_id text not null check(char_length(question_id) between 1 and 120),
 topic text not null check(char_length(topic) between 1 and 200),
 task_no text not null default '' check(char_length(task_no)<=30),
 correct boolean not null,
 attempted_at timestamptz not null,
 response text check(char_length(response)<=8000),
 primary key(student_id,exam_type,event_id)
);
create index ec_practice_event_history on public.ec_practice_events(student_id,exam_type,attempted_at desc);
alter table public.ec_practice_events enable row level security;
revoke all on public.ec_practice_events from public,anon,authenticated;
grant select,insert on public.ec_practice_events to authenticated;
create policy ec_practice_own_read on public.ec_practice_events for select to authenticated using(student_id=(select auth.uid()));
create policy ec_practice_own_insert on public.ec_practice_events for insert to authenticated with check(student_id=(select auth.uid()) and attempted_at<=now()+interval '1 day');
create function ec_private.practice_report(p_student uuid,p_exam text,p_days integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_scope text; result jsonb; start_at timestamptz;
begin
 if auth.uid() is null or p_exam not in ('oge','ege') or p_days is null or p_days not in (0,7,30,60,90) then raise exception 'Invalid request';end if;
 if auth.uid()=p_student then v_scope:='all';
 else
 select s.scope into v_scope from public.ec_practice_sharing s join public.ec_teacher_links l using(teacher_id,student_id,exam_type) where s.teacher_id=auth.uid() and s.student_id=p_student and s.exam_type=p_exam and l.status='accepted';
 if v_scope is null then raise exception 'Access not granted';end if;
 end if;
 start_at:=case when p_days=0 then '-infinity'::timestamptz else now()-make_interval(days=>p_days) end;
 select jsonb_build_object('scope',v_scope,'topics',coalesce((select jsonb_agg(to_jsonb(t)) from (select topic,task_no,count(*) as attempts,count(*) filter(where not correct) as errors from public.ec_practice_events where student_id=p_student and exam_type=p_exam and attempted_at>=start_at group by topic,task_no order by count(*) filter(where not correct) desc) t),'[]'::jsonb),
 'weeks',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from (select date_trunc('week',attempted_at at time zone 'UTC')::date as week,count(*) as attempts,count(*) filter(where correct) as correct from public.ec_practice_events where student_id=p_student and exam_type=p_exam and attempted_at>=start_at group by 1) w),'[]'::jsonb),
 'mistakes',case when v_scope='all' then coalesce((select jsonb_agg(to_jsonb(m)) from (select question_id,topic,task_no,attempted_at,response from public.ec_practice_events where student_id=p_student and exam_type=p_exam and attempted_at>=start_at and not correct order by attempted_at desc limit 200) m),'[]'::jsonb) else '[]'::jsonb end) into result;
 return result;
end $$;
revoke all on function ec_private.practice_report(uuid,text,integer) from public,anon,authenticated;
grant execute on function ec_private.practice_report(uuid,text,integer) to authenticated;
create function public.ec_practice_report(p_student uuid,p_exam text,p_days integer) returns jsonb language sql security invoker set search_path='' as $$select ec_private.practice_report(p_student,p_exam,p_days)$$;
revoke all on function public.ec_practice_report(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.ec_practice_report(uuid,text,integer) to authenticated;