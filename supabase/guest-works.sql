create schema if not exists ec_private;
revoke all on schema ec_private from public;
grant usage on schema ec_private to anon,authenticated;
create table public.ec_guest_works (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 draft_id uuid not null references public.ec_work_drafts(id) on delete restrict,
 token uuid not null unique default gen_random_uuid(),
 title text not null,
 exam_type text not null check(exam_type in ('oge','ege')),
 mode text not null check(mode in ('practice','control')),
 questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 1 and 100),
 shuffle_questions boolean not null default false,
 expires_at timestamptz not null default (now()+interval '14 days'),
 closed boolean not null default false,
 created_at timestamptz not null default now()
);
create index ec_guest_works_teacher on public.ec_guest_works(teacher_id,created_at desc);
create index ec_guest_works_draft on public.ec_guest_works(draft_id);
create table public.ec_guest_submissions (
 id uuid primary key default gen_random_uuid(),
 guest_work_id uuid not null references public.ec_guest_works(id) on delete cascade,
 attempt_id uuid not null,
 student_name text not null check(char_length(trim(student_name)) between 1 and 100),
 answers jsonb not null check(jsonb_typeof(answers)='object' and octet_length(answers::text)<=1000000),
 submitted_at timestamptz not null default now(),
 unique(guest_work_id,attempt_id)
);
alter table public.ec_guest_works enable row level security;
alter table public.ec_guest_submissions enable row level security;
revoke all on public.ec_guest_works,public.ec_guest_submissions from public,anon,authenticated;
grant select on public.ec_guest_works,public.ec_guest_submissions to authenticated;
grant insert(teacher_id,draft_id) on public.ec_guest_works to authenticated;
grant update(closed) on public.ec_guest_works to authenticated;
create policy ec_guest_owner_read on public.ec_guest_works for select to authenticated using(teacher_id=(select auth.uid()));
create policy ec_guest_owner_insert on public.ec_guest_works for insert to authenticated with check(teacher_id=(select auth.uid()) and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher'));
create policy ec_guest_owner_close on public.ec_guest_works for update to authenticated using(teacher_id=(select auth.uid())) with check(teacher_id=(select auth.uid()));
create policy ec_guest_submissions_owner on public.ec_guest_submissions for select to authenticated using(exists(select 1 from public.ec_guest_works w where w.id=ec_guest_submissions.guest_work_id and w.teacher_id=(select auth.uid())));
create function ec_private.snapshot_guest_work() returns trigger language plpgsql security invoker set search_path='' as $$
declare d public.ec_work_drafts%rowtype;
begin
 if new.teacher_id is distinct from auth.uid() then raise exception 'Not your work'; end if;
 select * into d from public.ec_work_drafts where id=new.draft_id and teacher_id=new.teacher_id;
 if not found then raise exception 'Draft not found'; end if;
 new.title:=d.title;new.exam_type:=d.exam_type;new.mode:=d.mode;new.shuffle_questions:=d.shuffle_questions;
 select jsonb_agg(jsonb_build_object('id',ord::text,'line',q->>'line','body',q->>'body','source',q->>'source') order by ord) into new.questions from jsonb_array_elements(d.questions) with ordinality as items(q,ord);
 if exists(select 1 from jsonb_array_elements(new.questions) q where coalesce(trim(q->>'body'),'')='') then raise exception 'Empty question';end if;
 return new;
end $$;
revoke all on function ec_private.snapshot_guest_work() from public,anon,authenticated;
create trigger ec_snapshot_guest_work before insert on public.ec_guest_works for each row execute function ec_private.snapshot_guest_work();
create function ec_private.guest_load(p_token uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare w public.ec_guest_works%rowtype;
begin
 select * into w from public.ec_guest_works where token=p_token and not closed and expires_at>now();
 if not found then raise exception 'Ссылка недоступна или истекла';end if;
 return jsonb_build_object('title',w.title,'exam_type',w.exam_type,'mode',w.mode,'questions',w.questions,'shuffle_questions',w.shuffle_questions);
end $$;
create function ec_private.guest_submit(p_token uuid,p_attempt uuid,p_name text,p_answers jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare w public.ec_guest_works%rowtype;
begin
 if p_attempt is null or p_name is null or char_length(trim(p_name)) not between 1 and 100 or p_answers is null or jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>1000000 then raise exception 'Проверьте имя и ответы';end if;
 select * into w from public.ec_guest_works where token=p_token for update;
 if not found then raise exception 'Ссылка недоступна или истекла';end if;
 if exists(select 1 from public.ec_guest_submissions where guest_work_id=w.id and attempt_id=p_attempt) then return true;end if;
 if w.closed or w.expires_at<=now() then raise exception 'Ссылка недоступна или истекла';end if;
 if (select count(*) from public.ec_guest_submissions where guest_work_id=w.id)>=100 then raise exception 'Лимит отправок исчерпан';end if;
 if (select count(*) from jsonb_each(p_answers))<>jsonb_array_length(w.questions) or exists(select 1 from jsonb_each(p_answers) a where jsonb_typeof(a.value)<>'string' or char_length(a.value#>>'{}')>8000 or not exists(select 1 from jsonb_array_elements(w.questions) q where q->>'id'=a.key)) then raise exception 'Проверьте ответы';end if;
 insert into public.ec_guest_submissions(guest_work_id,attempt_id,student_name,answers) values(w.id,p_attempt,trim(p_name),p_answers);
 return true;
end $$;
revoke all on function ec_private.guest_load(uuid),ec_private.guest_submit(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ec_private.guest_load(uuid),ec_private.guest_submit(uuid,uuid,text,jsonb) to anon,authenticated;
create function public.ec_guest_load(p_token uuid) returns jsonb language sql security invoker set search_path='' as $$select ec_private.guest_load(p_token)$$;
create function public.ec_guest_submit(p_token uuid,p_attempt uuid,p_name text,p_answers jsonb) returns boolean language sql security invoker set search_path='' as $$select ec_private.guest_submit(p_token,p_attempt,p_name,p_answers)$$;
revoke all on function public.ec_guest_load(uuid),public.ec_guest_submit(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ec_guest_load(uuid),public.ec_guest_submit(uuid,uuid,text,jsonb) to anon,authenticated;