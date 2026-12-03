create table public.ec_classes (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.ec_profiles(user_id) on delete cascade,
 exam_type text not null check (exam_type in ('oge','ege')),
 name text not null check (char_length(trim(name)) between 1 and 100),
 created_at timestamptz not null default now(),
 unique(id,teacher_id,exam_type)
);
create table public.ec_class_members (
 class_id uuid not null,
 teacher_id uuid not null,
 student_id uuid not null,
 exam_type text not null,
 added_at timestamptz not null default now(),
 primary key(class_id,student_id),
 foreign key(class_id,teacher_id,exam_type) references public.ec_classes(id,teacher_id,exam_type) on delete cascade,
 foreign key(teacher_id,student_id,exam_type) references public.ec_teacher_links(teacher_id,student_id,exam_type) on delete cascade
);
create index ec_class_owner_idx on public.ec_classes(teacher_id);
create index ec_class_member_link_idx on public.ec_class_members(teacher_id,student_id,exam_type);
create index ec_class_member_student_idx on public.ec_class_members(student_id,class_id);
alter table public.ec_classes enable row level security;
alter table public.ec_class_members enable row level security;
revoke all on public.ec_classes, public.ec_class_members from public, anon, authenticated;
grant select,insert,delete on public.ec_classes,public.ec_class_members to authenticated;
grant update(name) on public.ec_classes to authenticated;
create policy ec_classes_read on public.ec_classes for select to authenticated using (
 teacher_id=(select auth.uid()) or exists(select 1 from public.ec_class_members m where m.class_id=ec_classes.id and m.student_id=(select auth.uid()))
);
create policy ec_classes_create on public.ec_classes for insert to authenticated with check (
 teacher_id=(select auth.uid()) and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher')
);
create policy ec_classes_rename on public.ec_classes for update to authenticated using (teacher_id=(select auth.uid())) with check (teacher_id=(select auth.uid()));
create policy ec_classes_delete on public.ec_classes for delete to authenticated using (teacher_id=(select auth.uid()));
create policy ec_members_read on public.ec_class_members for select to authenticated using (
 (teacher_id=(select auth.uid()) or student_id=(select auth.uid())) and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_class_members.teacher_id and l.student_id=ec_class_members.student_id and l.exam_type=ec_class_members.exam_type and l.status='accepted')
);
create policy ec_members_add on public.ec_class_members for insert to authenticated with check (
 teacher_id=(select auth.uid()) and exists(select 1 from public.ec_profiles p where p.user_id=(select auth.uid()) and p.role='teacher') and exists(select 1 from public.ec_teacher_links l where l.teacher_id=ec_class_members.teacher_id and l.student_id=ec_class_members.student_id and l.exam_type=ec_class_members.exam_type and l.status='accepted')
);
create policy ec_members_remove on public.ec_class_members for delete to authenticated using (teacher_id=(select auth.uid()) or student_id=(select auth.uid()));