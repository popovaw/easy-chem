create view public.ec_teacher_answer_facts with (security_invoker=true) as
with attempts as (
 select 'account'::text as kind,s.work_id as submission_id,w.teacher_id,w.student_id,null::text as guest_name,w.class_id,w.batch_id,w.draft_id,w.title,w.exam_type,w.mode,s.submitted_at,s.answers
 from public.ec_work_submissions s join public.ec_assigned_works w on w.id=s.work_id where w.teacher_id=(select auth.uid())
 union all
 select 'guest',s.id,w.teacher_id,null::uuid,s.student_name,null::uuid,w.id,w.draft_id,w.title,w.exam_type,w.mode,s.submitted_at,s.answers
 from public.ec_guest_submissions s join public.ec_guest_works w on w.id=s.guest_work_id where w.teacher_id=(select auth.uid())
), expanded as (
 select a.kind,a.submission_id,a.teacher_id,a.student_id,a.guest_name,a.class_id,a.batch_id,a.title,a.exam_type,a.mode,a.submitted_at,ord::int as question_no,
 coalesce(q->>'id','') as source_id,coalesce(q->>'line','') as task_no,
 coalesce(nullif(trim(q->>'topic'),''),'Без темы') as topic,
 coalesce(q->>'body','') as body,coalesce(q->>'answer','') as answer_key,
 coalesce(a.answers->>(ord::text),'') as response,
 coalesce(q->>'answerMode','source') as answer_mode
 from attempts a join public.ec_work_drafts d on d.id=a.draft_id and d.teacher_id=a.teacher_id
 cross join lateral jsonb_array_elements(d.questions) with ordinality as items(q,ord)
), normalized as (
 select e.*,replace(regexp_replace(lower(trim(response)),'[[:space:]]','','g'),'.',',') as r,
 replace(regexp_replace(lower(trim(answer_key)),'[[:space:]]','','g'),'.',',') as k,
 (answer_mode='set' or (answer_mode='source' and body ~* 'выберите' and body ~* 'номера выбранных' and body !~* 'расположите|соответстви|порядке|нужной последовательности')) as is_set
 from expanded e
)
select kind,submission_id,teacher_id,student_id,guest_name,class_id,batch_id,title,exam_type,mode,submitted_at,question_no,source_id,task_no,topic,body,answer_key,response,
 case when answer_mode='manual' or task_no ~ '^[0-9]+$' and ((exam_type='ege' and task_no::int>=29) or (exam_type='oge' and task_no::int>=20)) then 'pending'
 when r='' then 'incorrect'
 when is_set and k ~ '^[1-9]+$' and r ~ '^[1-9]+$' then
 case when (select string_agg(v,' ' order by v) from regexp_split_to_table(r,'') v)=(select string_agg(v,' ' order by v) from regexp_split_to_table(k,'') v) then 'correct' else 'incorrect' end
 when k ~ '^-?[0-9]+(,[0-9]+)?$' and r=k then 'correct'
 when k ~ '^-?[0-9]+(,[0-9]+)?$' and (body ~* 'в нужной последовательности|в порядке|установите соответствие|расположите' or (exam_type='ege' and task_no in ('26','27','28')) or (exam_type='oge' and task_no in ('18','19'))) then 'incorrect'
 else 'pending' end as auto_status
from normalized;
revoke all on public.ec_teacher_answer_facts from public,anon,authenticated;
grant select on public.ec_teacher_answer_facts to authenticated;
create table public.ec_answer_reviews (
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 kind text not null check(kind in ('account','guest')),
 submission_id uuid not null,
 question_no integer not null check(question_no between 1 and 100),
 status text not null check(status in ('correct','incorrect','excluded','pending')),
 updated_at timestamptz not null default now(),
 primary key(teacher_id,kind,submission_id,question_no)
);
alter table public.ec_answer_reviews enable row level security;
revoke all on public.ec_answer_reviews from public,anon,authenticated;
grant select,insert on public.ec_answer_reviews to authenticated;
grant update(status,updated_at) on public.ec_answer_reviews to authenticated;
create policy ec_reviews_read on public.ec_answer_reviews for select to authenticated using(teacher_id=(select auth.uid()));
create policy ec_reviews_insert on public.ec_answer_reviews for insert to authenticated with check(teacher_id=(select auth.uid()) and exists(select 1 from public.ec_teacher_answer_facts f where f.teacher_id=ec_answer_reviews.teacher_id and f.kind=ec_answer_reviews.kind and f.submission_id=ec_answer_reviews.submission_id and f.question_no=ec_answer_reviews.question_no));
create policy ec_reviews_update on public.ec_answer_reviews for update to authenticated using(teacher_id=(select auth.uid())) with check(teacher_id=(select auth.uid()) and exists(select 1 from public.ec_teacher_answer_facts f where f.teacher_id=ec_answer_reviews.teacher_id and f.kind=ec_answer_reviews.kind and f.submission_id=ec_answer_reviews.submission_id and f.question_no=ec_answer_reviews.question_no));
create view public.ec_teacher_results with(security_invoker=true) as
 select f.*,coalesce(r.status,f.auto_status) as status,(r.status is not null) as manually_reviewed
 from public.ec_teacher_answer_facts f left join public.ec_answer_reviews r on r.teacher_id=f.teacher_id and r.kind=f.kind and r.submission_id=f.submission_id and r.question_no=f.question_no;
revoke all on public.ec_teacher_results from public,anon,authenticated;
grant select on public.ec_teacher_results to authenticated;