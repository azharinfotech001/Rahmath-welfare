-- Phase 3 review fixes (database part).
--
-- 1. Staff open an applicant's documents only once the application has been submitted. While it is
--    a draft the applicant may still replace or remove a file, and the society has not yet been
--    asked to look at it. Documents attached to no application are unaffected.
-- 2. Membership officers cannot read other staff profiles (only super_admin, society_admin and
--    auditor can), so the application history and "reviewed by" lines could not name the
--    colleague who acted. public.staff_names() returns names only, to membership staff signed in
--    with MFA, for at most 200 ids at a time.

create or replace function public.log_document_access(document_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  document public.member_documents;
begin
  if not private.has_any_role('{super_admin,society_admin,membership_officer,auditor}') then
    raise exception 'Only membership staff signed in with MFA can open member documents' using errcode = '42501';
  end if;
  select d.* into document
  from public.member_documents d
  left join public.membership_applications a on a.id = d.application_id
  where d.id = log_document_access.document_id
    -- Sent at least once (submitted_at stays set through later requests for information), so a
    -- status added later for unsent applications cannot open them by accident.
    and (d.application_id is null or a.submitted_at is not null);
  if document.id is null then
    raise exception 'There is no submitted document with that id' using errcode = 'P0001';
  end if;
  insert into public.document_access_log (document_id, owner_id, accessed_by)
  values (document.id, document.owner_id, auth.uid());
  return document.storage_path;
end
$$;

create function public.staff_names(user_ids uuid[])
returns table (user_id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_any_role('{super_admin,society_admin,membership_officer,auditor}') then
    raise exception 'Only membership staff signed in with MFA can see staff names' using errcode = '42501';
  end if;
  if coalesce(cardinality(staff_names.user_ids), 0) > 200 then
    raise exception 'Ask for at most 200 names at a time' using errcode = 'P0001';
  end if;
  return query
    select s.user_id, s.full_name
    from public.staff_profiles s
    where s.user_id = any (staff_names.user_ids);
end
$$;

revoke execute on function public.staff_names(uuid[]) from public, anon;
grant execute on function public.staff_names(uuid[]) to authenticated;
