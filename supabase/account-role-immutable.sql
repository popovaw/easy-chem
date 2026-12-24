-- Account role is a permanent registration choice. Target exam is editable.
create function ec_private.ec_lock_profile_role() returns trigger
language plpgsql security invoker set search_path=''
as $$
begin
 if new.role is distinct from old.role then
   raise exception using errcode='42501',message='Роль аккаунта выбирается при регистрации и не меняется';
 end if;
 return new;
end;
$$;
revoke all on function ec_private.ec_lock_profile_role() from public,anon,authenticated;
create trigger ec_lock_profile_role before update of role on public.ec_profiles
for each row execute function ec_private.ec_lock_profile_role();
