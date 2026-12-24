# RAHMATH WELFARE SOCIETY – COMPLETE DIGITAL FINANCIAL MANAGEMENT PLATFORM

## PROJECT INSTRUCTION

Act as a principal fintech software architect, senior full-stack engineer, Supabase/PostgreSQL specialist, cybersecurity engineer, mobile application developer and enterprise UI/UX designer.

Build a production-grade digital welfare finance management ecosystem for Rahmath Welfare Society, Karimnagar, Telangana, India.

This is an integrated platform with three distinct applications:

1. Public website – Rahmath Welfare Society.
2. Member application – Rahmath Member.
3. Administrative application – Rahmath Admin.

All three applications must use one centralized, secure Supabase backend with separate interfaces, authentication permissions and role-based access.

Do not create a static demonstration or frontend-only prototype. Implement real database operations, authentication, validation, business workflows, transaction records and audit trails.

IMPORTANT LEGAL BOUNDARY:

Rahmath Welfare Society must not be represented as a licensed bank or NBFC unless its legal authorization establishes that status. Verify the society's registration, governing documents and applicable Indian financial regulations before activating deposit-taking, savings accounts, lending, or payment custody. Until verified, use accurately labeled member contribution records and welfare-loan administration. Do not enable unauthorized financial activities.

---

# 1. BRAND IDENTITY

Brand: RAHMATH

Organization: Rahmath Welfare Society

Location: Karimnagar, Telangana, India.

Tagline:

"Empowering Communities. Supporting Families. Building Trust."

Brand personality:
- Trustworthy.
- Community-focused.
- Transparent.
- Professional.
- Modern.
- Ethical.
- Accessible.

Color palette:
- Emerald Green: #075E45.
- Navy Blue: #102A43.
- Gold: #D4AF6A.
- Off-white: #F8FAF8.
- White: #FFFFFF.

Use modern typography, elegant cards, professional financial dashboards, subtle animations and clean layouts.

Provide multilingual support:
- English.
- Urdu.
- Telugu.

Use INR currency formatting, Indian phone number validation and Indian date formats.

Make the application mobile-first and accessible to users with limited technical knowledge.

# 2. APPLICATION ARCHITECTURE

Create three separate experiences.

## APPLICATION A – PUBLIC WEBSITE

Routes:

/
 /about
 /mission
 /bila-sudi-qarz
 /membership
 /welfare-programs
 /donations
 /announcements
 /faq
 /contact
 /login
 /register
 /privacy
 /terms

Homepage sections:

1. Professional navigation.
2. Hero section.
3. About Rahmath Welfare Society.
4. Bila Sudi Qarz initiative.
5. How it works.
6. Membership benefits.
7. Welfare initiatives.
8. Community impact.
9. Announcements.
10. Testimonials with permission.
11. Contact information.
12. Footer.

Include prominent buttons:
- Become a Member.
- Member Login.
- Apply for Bila Sudi Qarz.
- Learn About Our Mission.

Do not invent organization registration details, historical achievements, testimonials, impact numbers or addresses. Use editable placeholders until verified.

## APPLICATION B – RAHMATH MEMBER

Create a dedicated member portal and mobile application.

Members must only access their own information.

Member navigation:

- Dashboard.
- My Savings / Contributions.
- My Loans.
- Repayment Schedule.
- Make Payment.
- Transaction History.
- Account Statements.
- Digital Membership Card.
- Notifications.
- Support.
- My Profile.

### Member dashboard

Display:

- Member name.
- Member ID.
- Membership status.
- Recorded savings or contribution balance, according to the approved legal model.
- Total loan allocated.
- Total loan disbursed.
- Total principal repaid.
- Outstanding principal.
- Monthly installment.
- Next repayment date.
- Pending payment status.
- Recent transactions.

Create a premium banking-style dashboard with visually distinct financial cards.

Never combine savings, contributions, donations and loan balances into a misleading single account balance.

### Member registration

Registration form:

- Full name.
- Mobile number.
- Email, optional.
- Date of birth, where required.
- Address.
- District.
- Occupation.
- Profile photograph, optional.
- Identity verification information, where required.
- Supporting documents.
- Consent and declaration.

Use mobile OTP authentication.

Generate a unique membership application reference.

Membership workflow:
- Submitted.
- Under Review.
- Additional Information Required.
- Approved.
- Rejected.
- Suspended.

Only authorized membership officers can approve members.

Generate a unique member ID after approval.

Generate a downloadable digital membership card with QR-based verification. QR codes must expose only non-sensitive verification information.

# 3. MEMBER SAVINGS / CONTRIBUTION MANAGEMENT

Build a dedicated financial history module.

The organization must be able to configure the legally approved financial model.

Possible configurations:

A. Authorized savings or deposit account, only when the society is legally permitted to offer it.

B. Member contribution records, where members contribute funds to the society without those records being represented as withdrawable savings accounts.

Features:

- Current recorded balance.
- Contribution history.
- Contribution dates.
- Contribution receipts.
- Monthly contribution records.
- Annual contribution summary.
- Authorized withdrawal requests, only if permitted.
- Transaction statements.
- Adjustment history.

Every transaction must be recorded in the database.

Do not let members edit their own financial records.

Every financial correction must be an authorized, traceable adjustment.

# 4. BILA SUDI QARZ – INTEREST-FREE LOAN MANAGEMENT

This is the central feature of Rahmath Welfare Society.

Create a complete interest-free welfare-loan management system.

## Loan application

Fields:

- Member ID.
- Applicant name.
- Requested loan amount.
- Loan purpose.
- Occupation.
- Monthly income, where required.
- Preferred repayment duration.
- Supporting documents.
- Guarantor information, if required by society policy.
- Declaration.
- Consent.

Generate a unique loan application number.

## Loan statuses

- Draft.
- Submitted.
- Under Review.
- Documents Required.
- Committee Review.
- Approved.
- Rejected.
- Ready for Disbursement.
- Disbursed.
- Active.
- Fully Repaid.
- Overdue.

## Loan approval workflow

1. Member submits an application.
2. Membership status is verified.
3. Loan officer reviews the application.
4. Additional documents can be requested.
5. Authorized committee members review it.
6. The decision is recorded.
7. Approval or rejection notification is sent.
8. Authorized finance staff record verified disbursement.
9. A repayment schedule is generated.
10. Member dashboard is updated.

Implement separation of duties.

A loan officer cannot approve their own application unless expressly authorized by an approved governance policy.

No AI-based automatic loan approval.

## Loan account details

Display:

- Application number.
- Loan account number.
- Approved amount.
- Disbursed amount.
- Disbursement date.
- Repayment duration.
- Monthly installment.
- Total principal repaid.
- Outstanding principal.
- Next due date.
- Loan status.

Interest rate must be 0% for the Bila Sudi Qarz product.

No automatic interest or compounding.

Any administrative fee must be separately disclosed, legally reviewed and explicitly approved.

# 5. MONTHLY LOAN REPAYMENT MANAGEMENT

Build a fully functional repayment system.

Example:

Loan amount: ₹60,000.
Duration: 12 months.
Interest: 0%.
Monthly installment: ₹5,000.

Automatically generate 12 repayment records.

Each schedule entry must contain:

- Installment number.
- Due date.
- Principal amount due.
- Amount paid.
- Remaining installment balance.
- Payment status.
- Payment reference.

Statuses:

- Upcoming.
- Due.
- Partially Paid.
- Paid.
- Overdue.
- Waived, only with authorized approval.
- Cancelled, with audit history.

Support:
- Monthly installments.
- Partial repayments if permitted.
- Early repayment if permitted.
- Full repayment.
- Manual payment recording.
- Payment reconciliation.

Use accurate rounding rules so the sum of all installments exactly matches the principal amount.

Never silently alter an approved repayment schedule.

Schedule modifications require authorization and an audit record.

# 6. MEMBER PAYMENT SYSTEM

Implement payment integration architecture.

Payment options:

- UPI.
- Bank transfer.
- NEFT.
- IMPS.
- Authorized payment gateway.

Payment workflow:

1. Member selects an outstanding installment.
2. System creates a unique payment intent.
3. Member initiates payment through the authorized provider.
4. Backend verifies the provider response.
5. Verify webhook signature.
6. Use idempotency to prevent duplicate payments.
7. Record successful payment.
8. Update repayment balance.
9. Generate digital receipt.
10. Update loan outstanding principal.
11. Notify the member.
12. Update the administrative dashboard.

Payment states:

- Initiated.
- Pending.
- Successful.
- Failed.
- Reversed.
- Reconciled.

Do not trust frontend payment confirmations.

Never collect or store UPI PINs, card PINs or banking passwords.

Also support verified offline payment recording by finance officers for cash and bank transfers, where the society permits them.

# 7. DIGITAL RECEIPTS AND STATEMENTS

Generate downloadable PDF receipts.

Every receipt must contain:

- Rahmath Welfare Society branding.
- Receipt number.
- Member ID.
- Member name.
- Payment amount.
- Payment date.
- Payment method.
- Transaction reference.
- Related loan account.
- Remaining principal.
- Authorized organization details.

Provide:
- Monthly statements.
- Annual statements.
- Contribution statements.
- Loan statements.
- Repayment history.

Receipts must only be generated from verified backend transactions.

# 8. APPLICATION C – RAHMATH ADMIN

Create a separate administrative dashboard.

Admin navigation:

- Dashboard.
- Members.
- Membership Applications.
- Savings / Contributions.
- Loan Applications.
- Loan Approvals.
- Active Loans.
- Disbursements.
- Repayments.
- Payment Reconciliation.
- Donations.
- Welfare Programs.
- Reports.
- Notifications.
- Staff Management.
- Roles and Permissions.
- Audit Logs.
- Settings.

## Dashboard metrics

Show:

- Total members.
- Active members.
- Pending registrations.
- Total recorded contributions.
- Pending loan applications.
- Approved loan amount.
- Total disbursed principal.
- Outstanding loan principal.
- Principal repayments received.
- Overdue installments.
- Fully repaid loans.
- Donations received.
- Welfare distributions.

Use actual database values, not hardcoded figures.

Provide date filters and drill-down functionality.

## Member management

Administrators can:

- Search members.
- Review profiles.
- Verify documents.
- Approve memberships.
- Suspend memberships.
- View authorized financial records.
- Generate member statements.
- Review member loan history.

## Loan management

Administrators can:

- Review applications.
- Request additional information.
- Record committee decisions.
- Approve or reject loans.
- Record disbursement.
- Configure repayment schedules within policy.
- Track outstanding loans.
- View repayment history.
- Record authorized adjustments.

## Collection management

Provide:

- Daily collections.
- Monthly collections.
- Payment reconciliation.
- Pending payments.
- Failed payments.
- Offline payment entries.
- Receipt management.
- Collection officer reports.

# 9. FINANCIAL ACCOUNTING ENGINE

Build a reliable financial recordkeeping architecture.

Use PostgreSQL NUMERIC or integer paise for all money calculations.

Never use JavaScript floating-point arithmetic as the source of truth for financial balances.

Create separate classifications for:

- Member contributions.
- Authorized savings, if permitted.
- Loan disbursements.
- Loan principal repayments.
- Donations.
- Welfare distributions.
- Administrative expenses.
- Other approved transactions.

Implement an append-only double-entry ledger.

Every journal entry must balance.

Fields:

- Journal ID.
- Transaction reference.
- Debit account.
- Credit account.
- Amount.
- Transaction date.
- Related member.
- Related loan.
- Payment reference.
- Created by.
- Approved by, where required.
- Audit metadata.

Use database transactions for all financial postings.

Prevent duplicate entries.

Never delete posted financial records.

Corrections must use reversal entries and replacement entries.

Provide reconciliation reports.

Do not describe internal ledger balances as actual bank-held balances.

# 10. AUTHENTICATION AND ROLE-BASED ACCESS

Use Supabase Auth.

Support:
- Mobile OTP.
- Email authentication.
- Password recovery where applicable.
- Secure session management.
- MFA for privileged administrators.

Roles:

1. Super Admin.
2. Society Admin.
3. Membership Officer.
4. Loan Officer.
5. Committee Member.
6. Finance Officer.
7. Collection Officer.
8. Auditor.
9. Member.

Use strict server-side role enforcement.

Implement Supabase RLS policies.

A member must never access another member's financial records.

Auditors have read-only access to authorized records.

Finance officers cannot approve their own unauthorized transactions.

No role escalation from frontend requests.

# 11. SUPABASE DATABASE

Create normalized PostgreSQL tables.

Core tables:

- profiles
- member_profiles
- memberships
- staff_profiles
- roles
- user_roles
- organization_settings
- member_financial_accounts
- member_contributions
- contribution_transactions
- loan_products
- loan_applications
- loan_documents
- loan_reviews
- loan_approvals
- loans
- loan_disbursements
- repayment_schedules
- repayment_transactions
- payment_intents
- payment_webhooks
- ledger_accounts
- journal_entries
- journal_lines
- donations
- donation_receipts
- welfare_programs
- welfare_distributions
- notifications
- support_tickets
- audit_logs

Include:
- UUID primary keys.
- Foreign keys.
- Unique constraints.
- Check constraints.
- Indexes.
- Created and updated timestamps.
- Appropriate status enums.
- Database functions.
- Transaction-safe operations.
- Strict RLS.

Create all schema changes as version-controlled SQL migrations.

Use Supabase Edge Functions for privileged financial operations.

Never expose service-role keys in browser or mobile applications.

# 12. MOBILE APPLICATION

Build a dedicated Android and iOS member application using React Native and Expo.

Application name: Rahmath Member.

Screens:

1. Splash.
2. Onboarding.
3. Mobile OTP login.
4. Registration.
5. Member dashboard.
6. Savings/contributions.
7. Loan details.
8. Repayment schedule.
9. Payment screen.
10. Payment success.
11. Payment receipt.
12. Transaction history.
13. Membership card.
14. Notifications.
15. Support.
16. Profile.

Optimize for affordable Android devices, slower networks and limited data plans.

Implement secure token storage, session expiry, protected navigation and push notifications.

The mobile app must use the same backend and business logic as the web portal.

# 13. NOTIFICATIONS

Implement:

- Membership registration confirmation.
- Membership approval.
- Loan application received.
- Loan approval.
- Loan rejection.
- Additional document request.
- Loan disbursement.
- Upcoming installment reminder.
- Due-date reminder.
- Successful repayment.
- Failed payment.
- Overdue repayment.
- Fully repaid loan.

Support in-app, SMS, email and push notifications through configured providers.

Use configurable notification templates in English, Urdu and Telugu.

Do not expose sensitive financial information in lock-screen notifications.

# 14. SECURITY AND COMPLIANCE

Implement:

- Strict RLS.
- Server-side authorization.
- Input validation.
- Rate limiting.
- Secure file upload.
- File type restrictions.
- MFA for administrators.
- Encryption in transit.
- Secure secrets management.
- Audit logging.
- Backup and disaster recovery.
- Session security.
- API abuse prevention.
- Security monitoring.
- Data retention policies.
- Privacy and consent management.

Minimize collection of Aadhaar and other sensitive identity information.

Do not store banking credentials or OTPs.

Review applicable Indian laws and regulations, including relevant RBI requirements, IT Act requirements, applicable DPDP Act obligations and payment-provider requirements, with qualified legal/compliance professionals.

Do not assume that society registration automatically authorizes deposit-taking or lending.

# 15. TRANSPARENCY AND REPORTING

Create administrative reports:

- Member register.
- Contributions.
- Loan applications.
- Loan allocations.
- Disbursements.
- Repayment collections.
- Outstanding principal.
- Overdue loans.
- Fully repaid loans.
- Donations.
- Welfare distributions.
- Financial ledger.
- Reconciliation.
- Audit trail.

Allow authorized PDF, CSV and Excel exports.

Create a public transparency page displaying only approved aggregate statistics.

Never publish individual member details or private financial records.

# 16. DEVELOPMENT AND TESTING

Implement in phases.

Phase 1: Brand identity and responsive public website.

Phase 2: Supabase schema, authentication and RLS.

Phase 3: Member registration and membership verification.

Phase 4: Member portal and dashboard.

Phase 5: Savings/contribution management.

Phase 6: Bila Sudi Qarz application and approval.

Phase 7: Loan allocation and disbursement.

Phase 8: Monthly repayment management.

Phase 9: Payment gateway and reconciliation.

Phase 10: Administrative dashboard and reporting.

Phase 11: Android and iOS applications.

Phase 12: Security testing and production deployment.

Do not create fake payment integrations or placeholder success responses.

Do not mark a feature complete when only its frontend has been implemented.

For each feature, implement:
- UI.
- Database schema.
- RLS.
- Server-side logic.
- Validation.
- Error handling.
- Audit logging.
- Automated tests.

# 17. FINAL PRODUCTION ACCEPTANCE CRITERIA

The application must pass these tests:

1. Members can register and obtain approved membership.
2. Members can only view their own records.
3. Authorized contributions are correctly recorded.
4. Members can view their verified contribution balance.
5. Approved loans appear in the member app.
6. Loan disbursement is separately tracked.
7. Repayment schedules are mathematically correct.
8. Monthly repayments can be initiated.
9. Only verified successful payments update balances.
10. Duplicate payment callbacks do not create duplicate entries.
11. Members can download valid receipts.
12. Administrators can reconcile payments.
13. All financial corrections are auditable.
14. Role permissions are enforced at the database and server levels.
15. Backups can be restored.
16. Security and compliance reviews are completed.
17. Society management completes user acceptance testing.

# 18. EXECUTION INSTRUCTIONS

Begin by inspecting the existing Lovable project.

Preserve existing working functionality.

Do not unnecessarily recreate existing database tables.

First provide a short architecture assessment and implementation plan.

Then implement Phase 1 and Phase 2.

After completing each phase:
- Explain what was implemented.
- List database migrations.
- List security policies.
- List unfinished integrations.
- Run relevant tests.
- Identify blockers.

Continue through subsequent phases without introducing fake data or insecure shortcuts.

Use realistic demo data only in a clearly separated development environment.

The final deliverable must be a professional, secure, maintainable digital welfare finance platform for Rahmath Welfare Society.

Priority order:

1. Financial correctness.
2. Security.
3. Legal and regulatory compliance.
4. Member privacy.
5. Transparency.
6. Reliability.
7. User experience.
8. Visual design.