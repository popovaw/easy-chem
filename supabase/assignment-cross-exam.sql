-- Allow a confirmed pupil to receive work of either exam.
-- Keep class membership and consent to share independent practice exam-scoped.
alter policy ec_assigned_read on public.ec_assigned_works using (
 teacher_id=(select auth.uid()) or (student_id=(select auth.uid()) and exists(
  select 1 from public.ec_teacher_links l
  where l.teacher_id=ec_assigned_works.teacher_id and l.student_id=ec_assigned_works.student_id and l.status='accepted'
 ))
);
alter policy ec_assigned_insert on public.ec_assigned_works with check (
 teacher_id=(select auth.uid())
 and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher')
 and exists(select 1 from public.ec_teacher_links l
  where l.teacher_id=ec_assigned_works.teacher_id and l.student_id=ec_assigned_works.student_id and l.status='accepted')
 and (class_id is null or exists(select 1 from public.ec_class_members m
  where m.class_id=ec_assigned_works.class_id and m.teacher_id=ec_assigned_works.teacher_id and m.student_id=ec_assigned_works.student_id))
);
CREATE OR REPLACE FUNCTION ec_private.student_work_result(p_work uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w public.ec_assigned_works%rowtype; a jsonb; p public.ec_published_results%rowtype; result jsonb;
begin
 if auth.uid() is null then raise exception 'Войдите в аккаунт';end if;
 select * into w from public.ec_assigned_works where id=p_work and student_id=auth.uid();
 if not found or not exists(select 1 from public.ec_teacher_links l where l.teacher_id=w.teacher_id and l.student_id=w.student_id and l.status='accepted') then raise exception 'Работа недоступна';end if;
 select answers into a from public.ec_work_submissions where work_id=p_work and student_id=auth.uid();
 if not found then return jsonb_build_object('state','not_submitted');end if;
 select * into p from public.ec_published_results where work_id=p_work and teacher_id=w.teacher_id;
 if found then return jsonb_build_object('state','published','items',p.payload,'published_at',p.published_at);end if;
 select jsonb_agg(jsonb_build_object('id',ord::text,'topic',coalesce(q->>'topic','Без темы'),'status',g.status,'response',coalesce(a->>(ord::text),''),'answer_key',case when g.status in ('correct','incorrect') then q->>'answer' else null end,'comment','','max_points',case when q->>'answerMode'='file' and coalesce(q->>'maxPoints','') in ('1','2','3','4','5','6','7','8','9','10') then (q->>'maxPoints')::integer else ec_private.short_max_points(w.exam_type,coalesce(q->>'line',''),coalesce(q->>'answerMode','source'),coalesce(q->>'body',''),coalesce(q->>'answer','')) end,'earned_points',case when q->>'answerMode'='file' and coalesce(a->>(ord::text),'')='' then 0 when q->>'answerMode'='file' then null else ec_private.short_earned_points(w.exam_type,coalesce(q->>'line',''),coalesce(q->>'answerMode','source'),coalesce(q->>'body',''),coalesce(q->>'answer',''),coalesce(a->>(ord::text),'')) end) order by ord)
 into result from public.ec_work_drafts d cross join lateral jsonb_array_elements(d.questions) with ordinality items(q,ord)
 cross join lateral (select ec_private.grade_answer(w.exam_type,coalesce(q->>'line',''),coalesce(q->>'answerMode','source'),coalesce(q->>'body',''),coalesce(q->>'answer',''),coalesce(a->>(ord::text),'')) as status) g
 where d.id=w.draft_id and d.teacher_id=w.teacher_id;
 if result is not null and jsonb_array_length(result)=jsonb_array_length(w.questions) and not exists(select 1 from jsonb_array_elements(result) item where item->>'status' not in ('correct','incorrect')) then
  return jsonb_build_object('state','published','automatic',true,'items',result);
 end if;
 if w.mode='control' then return jsonb_build_object('state','waiting');end if;
 return jsonb_build_object('state','provisional','items',coalesce(result,'[]'::jsonb));
end $function$;
