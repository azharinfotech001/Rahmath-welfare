-- Phase 2.9 private storage buckets and read policies.
-- Object names are {owner_id}/{document_id}: ids only, never names, numbers or original file names.
-- Nobody uploads directly. Uploads go through signed upload URLs issued by an Edge Function after
-- a database function has created the document row (phase 3), so there are no insert, update or
-- delete policies here.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('member-documents', 'member-documents', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf']),
  ('loan-documents', 'loan-documents', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf']),
  ('receipts', 'receipts', false, 2097152, array['application/pdf']);

-- Owners read their own files; membership staff and the auditor read all member documents.
-- loan-documents and receipts get their policies with the features that use them (phases 6 and 7).
create policy member_documents_objects_read on storage.objects for select to authenticated
  using (
    bucket_id = 'member-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}'))
    )
  );
