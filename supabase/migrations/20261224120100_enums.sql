-- Phase 2.3 enums for status sets that only change with a migration.

-- Staff roles (ADR-0007). "Member" is not a role: it comes from an active membership.
create type public.app_role as enum (
  'super_admin',
  'society_admin',
  'membership_officer',
  'loan_officer',
  'committee_member',
  'finance_officer',
  'collection_officer',
  'auditor'
);

create type public.locale_code as enum ('en', 'ur', 'te');

-- ADR-0004: the legal model and the feature flags that only a two-person change may switch.
create type public.financial_model as enum ('contributions_only', 'authorized_savings');
create type public.setting_name as enum (
  'financial_model',
  'lending_enabled',
  'donations_enabled',
  'offline_cash_enabled',
  'foreign_donations_enabled'
);
create type public.change_request_status as enum ('pending', 'approved', 'rejected');

-- Spec section 2, membership workflow. "Suspended" belongs to the membership, not the application.
create type public.application_status as enum (
  'draft',
  'submitted',
  'under_review',
  'info_required',
  'approved',
  'rejected',
  'withdrawn'
);
create type public.membership_status as enum ('active', 'suspended', 'exited');

create type public.document_kind as enum ('photo', 'identity_proof', 'address_proof', 'other');
create type public.document_status as enum ('pending', 'verified', 'rejected');

create type public.consent_purpose as enum (
  'membership_terms',
  'data_processing',
  'sms_notifications',
  'email_notifications'
);

create type public.notification_channel as enum ('in_app', 'sms', 'email', 'push');
create type public.notification_status as enum ('pending', 'delivered', 'failed', 'cancelled');
