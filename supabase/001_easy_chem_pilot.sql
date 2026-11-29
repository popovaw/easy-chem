-- Easy-Chem, pilot v1. Run once in Supabase SQL Editor only after reviewing
-- existing tables. This migration uses ec_* names, so it does NOT change
-- profiles/user_progress or triggers from any earlier experiment.
-- Public question banks stay versioned files on Cloudflare Pages.

create table if not exists public.ec_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  target_exam text not null default 'oge' check (target_exam in ('oge', 'ege')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ec_profile_name_length check (char_length(full_name) <= 100)
);

create table if not exists public.ec_progress_snapshots (
  user_id uuid not null references auth.users(id) on delete cascade,
  module text not null check (module in ('oge', 'ege', 'chemfit', 'reactions', 'guide')),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, module),
  constraint ec_progress_size check (octet_length(data::text) <= 2000000)
);

create table if not exists public.ec_teacher_invites (
  code text primary key check (code ~ '^EC-[A-Z0-9]{10}$'),
  teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
  exam_type text not null check (exam_type in ('oge', 'ege')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

create table if not exists public.ec_teacher_links (
  teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
  student_id uuid not null references public.ec_profiles(user_id) on delete cascade,
  exam_type text not null check (exam_type in ('oge', 'ege')),
  teacher_name text not null default '',
  student_name text not null default '',
  status text not null default 'pending' check (status in ('pending','accepted')),
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (teacher_id, student_id, exam_type),
  check (teacher_id <> student_id),
  constraint ec_teacher_link_accepted_at check (
    (status = 'pending' and accepted_at is null) or
    (status = 'accepted' and accepted_at is not null)
  )
);

create index if not exists ec_invites_teacher_idx on public.ec_teacher_invites(teacher_id);
create index if not exists ec_links_student_idx on public.ec_teacher_links(student_id);

alter table public.ec_profiles enable row level security;
alter table public.ec_progress_snapshots enable row level security;
alter table public.ec_teacher_invites enable row level security;
alter table public.ec_teacher_links enable row level security;

-- Remove default exposure, then grant just what the browser needs.
revoke all on public.ec_profiles, public.ec_progress_snapshots,
  public.ec_teacher_invites, public.ec_teacher_links from anon;
revoke all on public.ec_profiles, public.ec_progress_snapshots,
  public.ec_teacher_invites, public.ec_teacher_links from authenticated;
grant select, insert, update on public.ec_profiles to authenticated;
grant select, insert, update on public.ec_progress_snapshots to authenticated;
grant select, insert, delete on public.ec_teacher_invites to authenticated;
grant select, delete on public.ec_teacher_links to authenticated;
grant update (status, accepted_at) on public.ec_teacher_links to authenticated;

drop policy if exists ec_profile_read_self on public.ec_profiles;
create policy ec_profile_read_self on public.ec_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ec_profile_create_self on public.ec_profiles;
create policy ec_profile_create_self on public.ec_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists ec_profile_edit_self on public.ec_profiles;
create policy ec_profile_edit_self on public.ec_profiles
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists ec_progress_read_self on public.ec_progress_snapshots;
create policy ec_progress_read_self on public.ec_progress_snapshots
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists ec_progress_create_self on public.ec_progress_snapshots;
create policy ec_progress_create_self on public.ec_progress_snapshots
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists ec_progress_edit_self on public.ec_progress_snapshots;
create policy ec_progress_edit_self on public.ec_progress_snapshots
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists ec_invites_read_owner on public.ec_teacher_invites;
create policy ec_invites_read_owner on public.ec_teacher_invites
  for select to authenticated using ((select auth.uid()) = teacher_id);
drop policy if exists ec_invites_create_owner on public.ec_teacher_invites;
create policy ec_invites_create_owner on public.ec_teacher_invites
  for insert to authenticated with check (
    (select auth.uid()) = teacher_id and
    exists (select 1 from public.ec_profiles p where p.user_id = (select auth.uid()) and p.role = 'teacher')
  );
drop policy if exists ec_invites_delete_owner on public.ec_teacher_invites;
create policy ec_invites_delete_owner on public.ec_teacher_invites
  for delete to authenticated using ((select auth.uid()) = teacher_id);

drop policy if exists ec_links_read_participant on public.ec_teacher_links;
create policy ec_links_read_participant on public.ec_teacher_links
  for select to authenticated using (
    (select auth.uid()) = teacher_id or (select auth.uid()) = student_id
  );
drop policy if exists ec_links_delete_participant on public.ec_teacher_links;
create policy ec_links_delete_participant on public.ec_teacher_links
  for delete to authenticated using (
    (select auth.uid()) = teacher_id or (select auth.uid()) = student_id
  );
drop policy if exists ec_links_teacher_approves on public.ec_teacher_links;
create policy ec_links_teacher_approves on public.ec_teacher_links
  for update to authenticated using ((select auth.uid()) = teacher_id)
  with check ((select auth.uid()) = teacher_id);
-- There is deliberately no INSERT policy on teacher_links.
-- A student requests a link with a code; the teacher must explicitly accept.
create or replace function public.ec_redeem_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := auth.uid();
  v_invite public.ec_teacher_invites%rowtype;
  v_student_name text;
  v_teacher_name text;
begin
  if v_student is null then raise exception 'Требуется вход в аккаунт'; end if;
  select p.full_name into v_student_name
  from public.ec_profiles p where p.user_id = v_student and p.role = 'student';
  if not found then raise exception 'Нужен аккаунт ученика'; end if;

  select i.* into v_invite from public.ec_teacher_invites i
  where i.code = upper(trim(p_code)) and i.expires_at > now();
  if not found then raise exception 'Код не найден или истёк'; end if;
  if v_student = v_invite.teacher_id then raise exception 'Нельзя присоединить себя'; end if;

  select p.full_name into v_teacher_name from public.ec_profiles p
  where p.user_id = v_invite.teacher_id and p.role = 'teacher';
  if not found then raise exception 'Приглашение преподавателя неактивно'; end if;

  insert into public.ec_teacher_links
    (teacher_id, student_id, exam_type, teacher_name, student_name, status)
  values (v_invite.teacher_id, v_student, v_invite.exam_type, v_teacher_name, v_student_name, 'pending')
  on conflict (teacher_id, student_id, exam_type) do nothing;
  return v_teacher_name;
end;
$$;

revoke all on function public.ec_redeem_invite(text) from public, anon;
grant execute on function public.ec_redeem_invite(text) to authenticated;

-- A teacher can see requests, then confirm individually; personal practice stays private.
-- Real assignments/submissions will use a separate, reviewed migration.
