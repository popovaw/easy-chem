create table public.ec_work_drafts (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 exam_type text not null check (exam_type in ('oge','ege')),
 title text not null check (char_length(trim(title)) between 1 and 150),
 mode text not null check (mode in ('practice','control')),
 questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 1 and 100 and octet_length(questions::text)<=1000000),
 shuffle_questions boolean not null default false,
 shuffle_options boolean not null default false,
 created_at timestamptz not null default now()
);
create index ec_work_drafts_owner on public.ec_work_drafts(teacher_id,created_at desc);
alter table public.ec_work_drafts enable row level security;
revoke all on public.ec_work_drafts from public,anon,authenticated;
grant select,insert,delete on public.ec_work_drafts to authenticated;
create policy ec_drafts_read on public.ec_work_drafts for select to authenticated using (teacher_id=(select auth.uid()));
create policy ec_drafts_insert on public.ec_work_drafts for insert to authenticated with check (teacher_id=(select auth.uid()) and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher'));
create policy ec_drafts_delete on public.ec_work_drafts for delete to authenticated using (teacher_id=(select auth.uid()));