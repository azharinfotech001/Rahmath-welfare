# Role matrix

**Status**: draft, pending the society's approval ([S16](../OPEN-QUESTIONS.md#society-policy)). The database enforces exactly this table, and `supabase/tests/database/020_rls_staff_matrix.test.sql` fails if the two drift apart. Later phases add rows for their own tables.

Rules that apply to every row:

- Every staff role counts only at MFA level aal2 ([ADR-0007](../adr/0007-staff-mfa-and-role-enforcement.md)). At aal1 a staff user is treated as a member or as nobody.
- "Member" is not a granted role. It means "the signed-in person, for their own records only".
- Nobody writes these tables directly. Every change goes through a database function that checks the caller, records an audit row and, where noted, needs a second person.
- The auditor reads and changes nothing in the society's records; like anyone signed in, they can still update their own display name and language and mark their own notifications read. Auditor cannot be combined with any other staff role, and the database enforces that with a constraint as well as in `grant_role`.

Key: **R** read, **own** only the caller's own rows, **—** no access.

| Data | Member | Super admin | Society admin | Membership officer | Loan officer | Committee member | Finance officer | Collection officer | Auditor |
|---|---|---|---|---|---|---|---|---|---|
| `profiles` | own | R | R | R | R | R | R | R | R |
| `staff_profiles` | own | R | R | — | — | — | — | — | R |
| `roles` | — | R | R | R | R | R | R | R | R |
| `user_roles` | own | R | R | — | — | — | — | — | R |
| `audit_logs` | — | R | — | — | — | — | — | — | R |
| `organization_settings` | R | R | R | R | R | R | R | R | R |
| `settings_change_requests` | — | R | R | — | — | — | — | — | R |
| `super_admin_change_requests` | — | R | R | — | — | — | — | — | R |
| `members` (all columns) | own | R | R | R | — | — | — | — | R |
| Member directory (`member_directory()`: member number, name, membership status) | — | R | R | R | R | R | R | R | R |
| `membership_applications` | own | R | R | R | — | — | — | — | R |
| `memberships` | own | R | R | R | — | — | — | — | R |
| `member_documents` | own | R | R | R | — | — | — | — | R |
| Member document files | own | through `log_document_access` | through `log_document_access` | through `log_document_access` | — | — | — | — | through `log_document_access` |
| `membership_events` (status history with reasons) | own | R | R | R | — | — | — | — | R |
| `document_access_log` (who opened which document) | — | R | R | — | — | — | — | — | R |
| Own membership card (`my_membership_card()`) | own | — | — | — | — | — | — | — | — |
| `consents` | own | R | R | R | — | — | — | — | R |
| `notification_outbox` | own (in-app) | — | — | — | — | — | — | — | — |
| Ledger tables (`ledger` schema) | — | — | — | — | — | — | — | — | — |

Actions:

| Action | Who | Extra conditions |
|---|---|---|
| Add a staff profile (`create_staff_profile`) | Super admin | The person already has an account (invited by email, task 2.13). A profile alone grants nothing. |
| Grant or revoke a staff role other than super admin (`grant_role`, `revoke_role`) | Super admin | Never to yourself. Only to someone with an active staff profile and a verified authenticator app. Auditor cannot be combined with another role. |
| Deactivate or reactivate a staff member (`set_staff_active`) | Super admin | Never yourself; a reason is required. A super admin's role must be removed first (two-person). Deactivation revokes every role the person holds; reactivation restores none. |
| Propose granting or removing super admin (`request_super_admin_change`) | Super admin | Only for someone with an active staff profile and a verified authenticator; one pending proposal per person. |
| Approve or reject that proposal (`approve_super_admin_change`, `reject_super_admin_change`) | Super admin | Approval must come from a different person from the proposer, never the person being changed, and the proposer must still be an active super admin. The last super admin with a verified authenticator cannot be removed. The proposer may withdraw by rejecting. |
| Create the first two super admins (`private.bootstrap_super_admins`) | Database owner only (technical custodian at setup) | Two different people, both with a verified authenticator. Refused once any super admin has ever existed. |
| Request a change to the financial model or a feature flag (`request_setting_change`) | Super admin | Must cite a legal opinion or committee resolution. |
| Approve or reject that request (`approve_setting_change`, `reject_setting_change`) | Super admin | Approval must come from a different person, and the requester must still be an active super admin. Anyone of them may reject. |
| Save, change and submit a membership application; add or remove its documents (`save_membership_application`, `add_application_document`, `remove_application_document`, `submit_membership_application`) | The applicant, signed in with a verified mobile number | Own application only; documents change only in a draft or after information was requested; an identity document is required; consent to the current notice version. |
| Start a review, request information, verify or reject documents, approve or reject an application (`start_membership_review`, `request_membership_information`, `review_member_document`, `approve_membership_application`, `reject_membership_application`) | Membership officer | Never on your own application. Approval needs a verified identity document and every document reviewed. Requests for information and rejections need a reason, which the applicant sees. |
| Suspend or reinstate a membership (`set_membership_status`) | Membership officer, society admin | Never your own; a reason is required, which the member sees. |
| Open a member document (`log_document_access`) | Super admin, society admin, membership officer, auditor | Every opening is logged; the admin server then reads the file with the service role (ADR-0009). |
| Confirm a stored upload; check a membership card (`confirm_document_upload`, `verify_member_card`) | The web server only (service role) | Not callable by any signed-in or anonymous user. The card check is rate-limited per client and shows only the member ID, first name and active status (S14). |
| Update your own display name and language (`update_my_profile`) | Anyone signed in | Only those two fields. |
| Mark your own in-app notification as read (`mark_notification_read`) | Anyone signed in | Own notifications only. |

Why the read access is drawn this way:

- Loan, committee, finance and collection staff see members' names, numbers and membership status, because they record loans and payments against them. They get these through `member_directory()`, not the tables, so dates of birth, addresses, PIN codes and occupations stay hidden from them. They do not see identity documents, applications or consents.
- Identity documents are limited to membership officers, the two admin roles and the auditor.
- Nobody reads the ledger tables directly. Balances and statements will be read through functions that check the caller (phase 5 onwards).
- Notifications can contain personal details, so only the recipient reads them.
