# Open questions

Decisions the software cannot make on its own. Each one names who should answer it and what it holds up. Until a question is answered, the platform uses the safe default shown, and nothing that depends on it is switched on in production.

**Who answers**: L = the society's lawyer or compliance adviser; A = the society's chartered accountant (CA); S = the society's management committee; O = the society (facts about the organization); V = the society, as the owner of each external account; T = the project owner.

**Status**: every question below is **open** as of 2026-12-25 unless marked answered.

## Legal and compliance

| ID | Question | Why it matters | Safe default until answered | Holds up |
|---|---|---|---|---|
| L1 | What is the society's legal form and registration (Act, registration number, date, registering authority), and do its bylaws allow it to accept member contributions and give interest-free loans to members? | Registration alone does not authorize deposit-taking or lending. Every financial feature depends on this. | Lending, savings and offline cash all switched off in production. | Go-live of phases 5–9 |
| L2 | Are member contributions refundable when a member leaves? If yes, do they count as "deposits" under the Banning of Unregulated Deposit Schemes Act 2019 or section 45S of the RBI Act? | Decides whether the platform may run in "contributions only" or "authorized savings" mode, and how contributions are recorded in the accounts. | "Contributions only"; no withdrawals; contributions never shown as a savings balance. | Go-live of phase 5; ledger account 2000 |
| L3 | Does lending interest-free to members require a licence or registration under Telangana's money-lending law, or any RBI requirement? | The central Bila Sudi Qarz feature may need a licence even at 0% interest. | Lending switched off in production. | Go-live of phases 6–9 |
| L4 | What cash limits apply to loan disbursements, repayments and other receipts? (Formerly sections 269SS, 269T and 269ST of the Income-tax Act 1961; confirm the equivalents in the Income-tax Act 2025.) | Cash disbursement or repayment above a limit may be prohibited. | Cash disbursement disabled; cash receipts only through maker-checker approval. | Phases 5, 7, 8 |
| L5 | May the society charge any administrative fee on loans? If so, how much, and how must it be disclosed? | The spec requires any fee to be legally reviewed and approved. | No fee (₹0); the loan product rejects any non-zero fee until approved. | Phase 6 |
| L6 | What identity proof must members provide? Is Aadhaar required, or can other documents be used? | The spec says to minimize Aadhaar collection. | No Aadhaar numbers stored; masked document copies only; alternative documents accepted. | Phase 3 |
| L7 | What must the privacy notice, consent wording, data-retention periods and breach process be under the DPDP Act 2023 and its 2025 Rules (and the dates they apply from)? Can minors be members? | Registration cannot launch without lawful consent and notice. | Draft consent text marked "pending legal review"; adults only. | Phase 3 go-live; /privacy page |
| L8 | Donations: does the society hold 12A/80G registration (affects receipt wording)? Is it registered under FCRA, or must foreign donations be refused? Must zakat, sadaqah or other restricted funds be kept separate, and may they be lent? | Wrong receipt wording or accepting foreign money can be unlawful; restricted funds may not be usable for loans. | Donations switched off; foreign donations refused. | Phase 10 |
| L9 | How should the mobile app be described to pass Google Play's personal-loan policy for India and Apple's review, given the society is not an RBI-regulated lender? | The member app could be rejected from the stores. | The app is positioned as a member records app; web portal remains available. | Phase 11 store release |
| L10 | Who drafts the Terms of Use and Privacy Policy for /terms and /privacy? | These pages must not contain invented legal text. | Pages show "Draft, pending legal review" placeholders. | Phase 1 go-live |
| L11 | If guarantors are required, what consent must guarantors give, and what can they see? | Guarantor details are a third person's personal data. | No guarantor feature. | Phase 6 |
| L12 | How long must financial records, documents and audit logs be kept, and when must they be deleted? | Statutory record-keeping must be balanced against erasure requests. | Keep everything; no automatic deletion. | Phase 12 retention jobs |

## Accounting

| ID | Question | Why it matters | Safe default until answered | Holds up |
|---|---|---|---|---|
| A1 | Approve the chart of accounts (provisional list in [ADR-0003](adr/0003-append-only-double-entry-ledger.md)). | Every posting uses it. | Provisional chart, marked draft. | Go-live of phases 5–10 |
| A2 | How should contributions be treated in the accounts: liability, corpus or income? (Depends on L2.) | Changes the account type and reports. | Recorded as a separate account; no balance shown as withdrawable. | Phase 5 go-live |
| A3 | How are loan waivers and write-offs accounted for, and who may approve them? | Waived principal must be recorded honestly. | No waivers. | Phase 8 |
| A4 | Confirm the financial year (April–March assumed) and the period-close procedure. | Closed periods cannot receive postings. | April–March; no periods closed. | Phase 5 |
| A5 | Are there existing contribution or loan records (paper or Excel) to import as opening balances? Who signs them off? | Members must see correct history from day one. | No import; ledger starts empty. | Go-live |
| A6 | Beyond depositing collected cash in the bank (entry kind `cash_deposit`), are there other money movements to record: refunds to members, or cash handed from one collector to another? | Each needs its own entry kind and approval rule. | Not supported; only the kinds in ADR-0003. | Phase 5 |

## Society policy

| ID | Question | Why it matters | Safe default until answered | Holds up |
|---|---|---|---|---|
| S1 | Loan products: minimum and maximum amount and duration, eligibility (length of membership, contribution history), and how many loans a member may hold at once. | Validation rules for applications. | One product, values marked placeholder; one active loan per member. | Phase 6 |
| S2 | Approval: who sits on the committee, how many approvals are needed (quorum), whether larger amounts need more approvers, and when a member must step aside (for example a relative's application). | Approvals cannot be recorded without these rules. | Loan officer review plus two distinct committee approvals; nobody acts on their own application. | Phase 6 |
| S3 | Are guarantors required? If so, how many, and what is their liability? | Changes the application form. | No guarantors. | Phase 6 |
| S4 | Repayment rules: should installments be rounded to the paisa or to whole rupees? On which day of the month are installments due? Is there a grace period? Are partial and early repayments allowed, and does an early repayment shorten the loan or reduce later installments? | Decides schedule generation and payment allocation. | Paisa rounding, extra paise on the first installments, due one month after disbursement, no grace period, partial and early repayment allowed, payments applied to the oldest installment first. | Phases 7–8 |
| S5 | Overdue handling: when is an installment overdue, how often are reminders sent, and what happens on a member's death or exit? | Notifications and loan status. | Overdue the day after the due date; reminders 3 days before and on the due date. | Phase 8 |
| S6 | Contributions: is there a fixed monthly amount, or any amount? | Decides whether contribution "dues" are tracked. | Any amount; no dues tracked. | Phase 5 |
| S7 | Offline payments: is cash accepted? Who collects it? Does the society have enough staff for one person to record and another to approve every payment? | Maker-checker needs two people per transaction. | Maker-checker always required; it is never switched off to save staff time. | Phases 5, 8 |
| S8 | **Answered 2026-12-25** (member IDs and application references): number formats for member IDs, application references, loan account numbers and receipt numbers. Must receipt numbers be gapless per financial year? | Printed on cards and receipts. | Answer: member IDs `RWS-M-000001`, gapless and never reused; application references `RWS-A-2026-000001`, gapless per calendar year (India time). Still open: loan account and receipt numbers (default: gapless per financial year). | Phases 6–9 |
| S9 | Which two or more people hold super admin? Who keeps the sealed break-glass account? What is the procedure if someone loses their authenticator? | Without this, admin access can be lost. The first two are created by a one-time bootstrap (see S17), so both must be named before go-live. | Nobody gets super admin in production until named. | Phase 2 go-live |
| S11 | Who pays payment-gateway charges: the society or the member? | A fee must never reduce the principal credited. | Society pays; full amount credited to the loan. | Phase 9 |
| S12 | Language: who will review the Urdu and Telugu translations? Should Urdu screens use Urdu digits (۱۲۳) or Western digits (123)? Which Urdu typeface reads best for members? | Wrong financial wording misleads members. | Western digits; machine-drafted translations marked for review. | Phase 1 go-live |
| S13 | Transparency page: which totals may be published, and the minimum group size before a figure is shown? | Must never reveal an individual member. | Page shows a placeholder until figures are approved. | Phase 10 |
| S14 | **Answered 2026-12-25**: what may the membership-card QR code reveal when scanned? | QR must expose only non-sensitive information. | Answer: the member ID, the first name and Active / Not active. The QR code carries only a random token; the details are looked up when it is scanned. | — |
| S15 | **Partly answered 2026-12-25**: who is eligible for membership (age, district, residency), and which documents are required? | Registration form rules. | Answer: at least one identity document must be uploaded before an application can be submitted. Default kept for the rest: adults only, any district in Telangana. Which documents are acceptable stays with L6. | Phase 3 go-live |
| S16 | Role matrix: is the draft in [security/role-matrix.md](security/role-matrix.md) right about which staff roles may see members, applications, identity documents and the audit log? | The database enforces it, and every later phase extends it. | The draft as written: need-to-know, identity documents limited to membership officers, both admin roles and the auditor. | Phase 3 go-live |
| S17 | **Answered 2026-12-24**: may one super admin add or remove another alone? | One person could otherwise promote a second account and defeat every two-person rule. | Answer: no. Super admin changes need a proposal from one super admin and approval from a different one; the first two come from a one-time bootstrap run by the technical custodian. | — |
| S18 | How long may a staff session last: a hard time-box (for example 8 to 12 hours) and an inactivity timeout (for example 30 minutes)? | A stolen or unattended staff session otherwise stays usable (threat model T24). | Not set locally; must be set on the hosted project before launch. | Phase 2 go-live |
| S19 | A membership officer signs in to the admin app with an email account, and applicants sign in with a mobile number. An officer could therefore apply from their own phone and approve that application from their staff account, and the database cannot tell the two accounts belong to one person. Should approvals need a second officer, or should officers declare their own applications? | Separation of duties (an officer must not approve their own membership). | Officers are told not to act on their own or relatives' applications; every approval names the officer in the status history for review. | Phase 3 go-live |

## Organization facts for the public website

Every item below appears on the website as a visibly marked placeholder until the society supplies the verified text. Nothing here will be invented.

| ID | Needed |
|---|---|
| O1 | Registration details to publish (name as registered, number, date, Act). |
| O2 | Office address, map location and office hours. |
| O3 | Public phone, WhatsApp and email. |
| O4 | Office-bearers or committee members to name on the About page, if any. |
| O5 | Verified mission, vision and history text. |
| O6 | Logo files and any existing brand material. |
| O7 | Impact figures and testimonials, each with written permission from the person quoted. |
| O8 | Bank details for donations, if they are to be published. |
| O9 | Domain name. |

## Accounts and vendors

These accounts should be opened in the society's name, not a developer's.

| ID | Question | Holds up |
|---|---|---|
| V1 | Which payment provider (for example Razorpay, Cashfree, PhonePe PG, Paytm) will the society apply to? Applying to two at once reduces the risk of refusal. Sandbox credentials are needed for testing. **Integration blocked until answered**; the provider interface and its tests will be built meanwhile. | Phase 9 |
| V2 | Which SMS provider, with DLT registration (entity, sender header, and each OTP and notification template in English, Urdu and Telugu)? Registration takes weeks. | Real OTP in phase 3 |
| V3 | Which transactional email provider? | Phase 3 |
| V4 | Where will the websites be hosted (for example Vercel), under whose account? | Phase 1 deployment |
| V5 | Supabase organization and plan. The Pro plan with point-in-time recovery is needed for acceptance criterion 15 (backups can be restored). Region: Mumbai (ap-south-1). | Phase 2 hosted environments |
| V6 | Apple and Google developer accounts as an organization (both need a D-U-N-S number, which takes time to obtain). | Phase 11 |
| V7 | Push notification keys (Expo push with FCM and APNs). | Phase 11 |
| V8 | CAPTCHA provider account for sign-in (Cloudflare Turnstile recommended; hCaptcha is the alternative), in the society's name. The portal already limits codes per number and per client (threat model T29), but only a CAPTCHA stops one person using many addresses. **Wiring blocked until answered**; Supabase Auth checks the token once `auth.captcha` is on. | Before `MEMBER_PORTAL_ENABLED` is turned on in production |

## Technical decisions for the project owner

| ID | Question | Recommendation |
|---|---|---|
| T1 | Approve ADRs 0001–0007 in [docs/adr/](adr/README.md). | **Answered 2026-12-24**: approved; ADRs accepted. |
| T2 | Install the local toolchain: pnpm, the Supabase CLI and a Docker runtime (Docker Desktop, OrbStack or Colima). None is installed on the development machine yet. | pnpm before phase 1; Supabase CLI and Docker before phase 2. |
| T3 | PDF rendering for Urdu and Telugu receipts (needs complex text shaping). | Decide in phase 5: an HTML-to-PDF service, or a shaping engine with a PDF library. |
| T4 | CI provider. | GitHub Actions (the repository is on GitHub). |
| T5 | Put an access proxy or IP allowlist in front of the admin app? | Yes, in phase 12, if the hosting choice (V4) supports it. |
