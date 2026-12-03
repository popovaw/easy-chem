create function ec_private.grade_answer(p_exam text,p_line text,p_mode text,p_body text,p_key text,p_response text)
returns text language plpgsql immutable security invoker set search_path='' as $$
declare
 r text:=replace(regexp_replace(lower(trim(coalesce(p_response,''))),'[[:space:]]','','g'),'.',',');
 k text:=replace(regexp_replace(lower(trim(coalesce(p_key,''))),'[[:space:]]','','g'),'.',',');
 is_set boolean:=p_mode='set' or (p_mode='source' and p_body ~* 'выберите' and p_body ~* 'номера выбранных' and p_body !~* 'расположите|соответстви|порядке|нужной последовательности');
begin
 if p_mode='manual' or (p_exam='ege' and p_line in ('29','30','31','32','33','34','35')) or (p_exam='oge' and p_line in ('20','21','22','23','24')) or k='' then return 'pending'; end if;
 if r='' then return 'incorrect'; end if;
 if is_set and k ~ '^[1-9]+$' and r ~ '^[1-9]+$' then
  if (select string_agg(v,'' order by v) from regexp_split_to_table(r,'') v)=(select string_agg(v,'' order by v) from regexp_split_to_table(k,'') v) then return 'correct';else return 'incorrect';end if;
 end if;
 if k ~ '^-?[0-9]+(,[0-9]+)?$' and r=k then return 'correct';end if;
 if k ~ '^-?[0-9]+(,[0-9]+)?$' and (p_mode='ordered' or p_body ~* 'в нужной последовательности|в порядке|установите соответствие|расположите' or (p_exam='ege' and p_line in ('26','27','28')) or (p_exam='oge' and p_line in ('18','19'))) then return 'incorrect';end if;
 return 'pending';
end $$;
revoke all on function ec_private.grade_answer(text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function ec_private.grade_answer(text,text,text,text,text,text) to authenticated;
create or replace view public.ec_teacher_answer_facts with (security_invoker=true) as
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
)

select kind,submission_id,teacher_id,student_id,guest_name,class_id,batch_id,title,exam_type,mode,submitted_at,question_no,source_id,task_no,topic,body,answer_key,response,
ec_private.grade_answer(exam_type,task_no,answer_mode,body,answer_key,response) as auto_status from expanded;
alter table public.ec_answer_reviews add column comment text not null default '' check(char_length(comment)<=4000);
grant update(comment) on public.ec_answer_reviews to authenticated;
create or replace view public.ec_teacher_results with(security_invoker=true) as
 select f.*,coalesce(r.status,f.auto_status) as status,(r.status is not null) as manually_reviewed,coalesce(r.comment,'') as comment
 from public.ec_teacher_answer_facts f left join public.ec_answer_reviews r on r.teacher_id=f.teacher_id and r.kind=f.kind and r.submission_id=f.submission_id and r.question_no=f.question_no;
create table public.ec_published_results(
 work_id uuid primary key references public.ec_work_submissions(work_id) on delete cascade,
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='array' and jsonb_array_length(payload) between 1 and 100 and octet_length(payload::text)<=4000000),
 published_at timestamptz not null default now()
);
alter table public.ec_published_results enable row level security;
revoke all on public.ec_published_results from public,anon,authenticated;
grant select,insert on public.ec_published_results to authenticated;
grant update(payload,published_at) on public.ec_published_results to authenticated;
create policy ec_published_read on public.ec_published_results for select to authenticated using(teacher_id=(select auth.uid()) or exists(select 1 from public.ec_assigned_works w where w.id=ec_published_results.work_id and w.student_id=(select auth.uid())));
create policy ec_published_insert on public.ec_published_results for insert to authenticated with check(teacher_id=(select auth.uid()) and exists(select 1 from public.ec_assigned_works w where w.id=ec_published_results.work_id and w.teacher_id=(select auth.uid())));
create policy ec_published_update on public.ec_published_results for update to authenticated using(teacher_id=(select auth.uid())) with check(teacher_id=(select auth.uid()) and exists(select 1 from public.ec_assigned_works w where w.id=ec_published_results.work_id and w.teacher_id=(select auth.uid())));
create function public.ec_publish_work(p_work uuid) returns boolean language plpgsql security invoker set search_path='' as $$
declare result jsonb; n int; pending int;
begin
 if auth.uid() is null then raise exception 'Войдите в аккаунт';end if;
 select count(*),count(*) filter(where status='pending'),
 jsonb_agg(jsonb_build_object('id',question_no::text,'topic',topic,'status',status,'response',response,'answer_key',case when status='excluded' then null else answer_key end,'comment',comment) order by question_no)
 into n,pending,result from public.ec_teacher_results where kind='account' and submission_id=p_work and teacher_id=auth.uid();
 if n=0 then raise exception 'Работа недоступна';end if;
 if pending>0 then raise exception 'Сначала проверьте все неоднозначные ответы';end if;
 insert into public.ec_published_results(work_id,teacher_id,payload) values(p_work,auth.uid(),result)
 on conflict(work_id) do update set payload=excluded.payload,published_at=now();
 return true;
end $$;
revoke all on function public.ec_publish_work(uuid) from public,anon,authenticated;
grant execute on function public.ec_publish_work(uuid) to authenticated;
create function ec_private.student_work_result(p_work uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.ec_assigned_works%rowtype; a jsonb; p public.ec_published_results%rowtype; result jsonb;
begin
 if auth.uid() is null then raise exception 'Войдите в аккаунт';end if;
 select * into w from public.ec_assigned_works where id=p_work and student_id=auth.uid();
 if not found or not exists(select 1 from public.ec_teacher_links l where l.teacher_id=w.teacher_id and l.student_id=w.student_id and l.exam_type=w.exam_type and l.status='accepted') then raise exception 'Работа недоступна';end if;
 select answers into a from public.ec_work_submissions where work_id=p_work and student_id=auth.uid();
 if not found then return jsonb_build_object('state','not_submitted');end if;
 select * into p from public.ec_published_results where work_id=p_work and teacher_id=w.teacher_id;
 if found then return jsonb_build_object('state','published','items',p.payload,'published_at',p.published_at);end if;
 if w.mode='control' then return jsonb_build_object('state','waiting');end if;
 select jsonb_agg(jsonb_build_object('id',ord::text,'topic',coalesce(q->>'topic','Без темы'),'status',g.status,'response',coalesce(a->>(ord::text),''),'answer_key',case when g.status in ('correct','incorrect') then q->>'answer' else null end,'comment','') order by ord)
 into result from public.ec_work_drafts d cross join lateral jsonb_array_elements(d.questions) with ordinality items(q,ord)
 cross join lateral (select ec_private.grade_answer(w.exam_type,coalesce(q->>'line',''),coalesce(q->>'answerMode','source'),coalesce(q->>'body',''),coalesce(q->>'answer',''),coalesce(a->>(ord::text),'')) as status) g
 where d.id=w.draft_id and d.teacher_id=w.teacher_id;
 return jsonb_build_object('state','provisional','items',coalesce(result,'[]'::jsonb));
end $$;
revoke all on function ec_private.student_work_result(uuid) from public,anon,authenticated;
grant execute on function ec_private.student_work_result(uuid) to authenticated;
create function public.ec_student_work_result(p_work uuid) returns jsonb language sql security invoker set search_path='' as $$select ec_private.student_work_result(p_work)$$;
revoke all on function public.ec_student_work_result(uuid) from public,anon,authenticated;
grant execute on function public.ec_student_work_result(uuid) to authenticated;