create table public.ec_assigned_works (
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null,
 draft_id uuid not null references public.ec_work_drafts(id) on delete restrict,
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 student_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 exam_type text not null check(exam_type in ('oge','ege')),
 class_id uuid references public.ec_classes(id) on delete set null,
 title text not null,
 mode text not null check(mode in ('practice','control')),
 questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 1 and 100),
 created_at timestamptz not null default now(),
 unique(batch_id,student_id)
);
create index ec_assigned_teacher on public.ec_assigned_works(teacher_id,created_at desc);
create index ec_assigned_student on public.ec_assigned_works(student_id,created_at desc);
create index ec_assigned_draft on public.ec_assigned_works(draft_id);
create index ec_assigned_class on public.ec_assigned_works(class_id);
create function public.ec_snapshot_work() returns trigger language plpgsql security invoker set search_path='' as $$
declare d public.ec_work_drafts%rowtype;
begin
 if new.teacher_id is distinct from auth.uid() then raise exception 'Not your work'; end if;
 select * into d from public.ec_work_drafts where id=new.draft_id and teacher_id=new.teacher_id;
 if not found then raise exception 'Draft not found'; end if;
 new.exam_type:=d.exam_type; new.title:=d.title; new.mode:=d.mode;
 select jsonb_agg(jsonb_build_object('id',ord::text,'source_id',q->>'id','line',q->>'line','body',q->>'body','source',q->>'source') order by case when d.shuffle_questions then random() else ord::double precision end)
 into new.questions from jsonb_array_elements(d.questions) with ordinality as items(q,ord);
 if exists(select 1 from jsonb_array_elements(new.questions) as q where coalesce(trim(q->>'body'),'')='') then raise exception 'Empty question'; end if;
 return new;
end $$;
revoke all on function public.ec_snapshot_work() from public,anon,authenticated;
create trigger ec_snapshot_work before insert on public.ec_assigned_works for each row execute function public.ec_snapshot_work();
alter table public.ec_assigned_works enable row level security;
revoke all on public.ec_assigned_works from public,anon,authenticated;
grant select on public.ec_assigned_works to authenticated;
grant insert(batch_id,draft_id,teacher_id,student_id,class_id) on public.ec_assigned_works to authenticated;
create policy ec_assigned_read on public.ec_assigned_works for select to authenticated using (
 teacher_id=(select auth.uid()) or (student_id=(select auth.uid()) and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_assigned_works.teacher_id and l.student_id=ec_assigned_works.student_id and l.exam_type=ec_assigned_works.exam_type and l.status='accepted'))
);
create policy ec_assigned_insert on public.ec_assigned_works for insert to authenticated with check (
 teacher_id=(select auth.uid()) and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher') and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_assigned_works.teacher_id and l.student_id=ec_assigned_works.student_id and l.exam_type=ec_assigned_works.exam_type and l.status='accepted')
 and (class_id is null or exists(select 1 from public.ec_class_members m where m.class_id=ec_assigned_works.class_id and m.teacher_id=ec_assigned_works.teacher_id and m.student_id=ec_assigned_works.student_id and m.exam_type=ec_assigned_works.exam_type))
);
create table public.ec_work_submissions (
 work_id uuid primary key references public.ec_assigned_works(id) on delete cascade,
 student_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 answers jsonb not null check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=1000000),
 submitted_at timestamptz not null default now()
);
create index ec_submissions_student on public.ec_work_submissions(student_id);
create function public.ec_validate_submission() returns trigger language plpgsql security invoker set search_path='' as $$
declare w public.ec_assigned_works%rowtype;
begin
 if new.student_id is distinct from auth.uid() then raise exception 'Not your submission'; end if;
 select * into w from public.ec_assigned_works where id=new.work_id and student_id=new.student_id;
 if not found then raise exception 'Work unavailable'; end if;
 if (select count(*) from jsonb_each(new.answers))<>jsonb_array_length(w.questions) or exists(select 1 from jsonb_each(new.answers) a where jsonb_typeof(a.value)<>'string' or char_length(a.value#>>'{}')>8000 or not exists(select 1 from jsonb_array_elements(w.questions) q where q->>'id'=a.key)) then raise exception 'Invalid answers'; end if;
 return new;
end $$;
revoke all on function public.ec_validate_submission() from public,anon,authenticated;
create trigger ec_validate_submission before insert on public.ec_work_submissions for each row execute function public.ec_validate_submission();
alter table public.ec_work_submissions enable row level security;
revoke all on public.ec_work_submissions from public,anon,authenticated;
grant select on public.ec_work_submissions to authenticated;
grant insert(work_id,student_id,answers) on public.ec_work_submissions to authenticated;
create policy ec_submission_read on public.ec_work_submissions for select to authenticated using (student_id=(select auth.uid()) or exists(select 1 from public.ec_assigned_works w where w.id=ec_work_submissions.work_id and w.teacher_id=(select auth.uid())));
create policy ec_submission_insert on public.ec_work_submissions for insert to authenticated with check (student_id=(select auth.uid()) and exists(select 1 from public.ec_assigned_works w where w.id=ec_work_submissions.work_id and w.student_id=(select auth.uid())));