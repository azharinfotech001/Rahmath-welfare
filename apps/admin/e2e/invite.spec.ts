import { expect, test, type Page } from '@playwright/test'
import { DEMO } from './support/accounts.ts'
import { invitationLink } from './support/mailpit.ts'
import { enrolAuthenticator, expectAccessible, signIn } from './support/session.ts'
import { localStack } from './support/stack.ts'

const INVITEE_PASSWORD = 'E2eInvitee2026Pass'
const RUN = Date.now()
const email = `e2e.invitee.${RUN}@example.com`
const name = `E2E Invitee ${RUN}`

// One super admin session for the whole file: the demo accounts get one authenticator per run.
test.describe.configure({ mode: 'serial' })
let page: Page

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage()
})
test.afterAll(async () => {
  await page.context().close()
})

async function openInvitee(): Promise<void> {
  await page.goto('/staff')
  await page.getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}

test('a super admin invites staff, who joins with a password and an authenticator', async ({
  browser,
  baseURL,
}) => {
  await signIn(page, DEMO.superAdminA.email)
  await enrolAuthenticator(page)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await page.goto('/staff/invite')
  await expectAccessible(page)

  // Nobody can sign up with an email address themselves: staff accounts only come from here
  // (private.before_user_created, threat model T16).
  const stack = localStack()
  const signUp = await fetch(`${stack.apiUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: stack.publishableKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      email: `e2e.selfsignup.${RUN}@example.com`,
      password: 'SelfSignup2026x',
    }),
  })
  expect(signUp.status).toBe(403)

  // An address that already has an account is refused rather than reused: inviting it would let
  // whoever set that account's password into the staff account (src/staff/invitation.ts).
  await page.getByLabel('Email address').fill(DEMO.auditor.email)
  await page.getByLabel('Full name').fill('E2E Existing Address')
  await page.getByRole('button', { name: 'Send invitation' }).click()
  await expect(page.locator('.feedback[role="alert"]')).toHaveText(
    'Someone with that email address already has an account.',
  )
  // A refused form keeps what was typed.
  await expect(page.getByLabel('Email address')).toHaveValue(DEMO.auditor.email)
  await expect(page.getByLabel('Full name')).toHaveValue('E2E Existing Address')

  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Full name').fill(name)
  await page.getByRole('button', { name: 'Send invitation' }).click()
  await expect(page.locator('.feedback[role="status"]')).toHaveText(`Invitation sent to ${email}.`)

  // The invitee, in a browser of their own.
  const link = await invitationLink(localStack().mailpitUrl, email)
  expect(new URL(link).origin).toBe(baseURL)
  const inviteeContext = await browser.newContext()
  const invitee = await inviteeContext.newPage()
  await invitee.goto(link)
  await expect(invitee.getByRole('heading', { name: 'Accept your invitation' })).toBeVisible()
  await invitee.getByRole('button', { name: 'Continue' }).click()
  await expect(invitee).toHaveURL(/\/set-password$/)
  await invitee.getByLabel('New password', { exact: true }).fill(INVITEE_PASSWORD)
  await invitee.getByLabel('Repeat the new password').fill(INVITEE_PASSWORD)
  await invitee.getByRole('button', { name: 'Save password' }).click()
  await expect(invitee).toHaveURL(/\/mfa$/)
  await enrolAuthenticator(invitee)
  await expect(invitee.getByText(/You have no roles yet/)).toBeVisible()

  // The same link cannot be used twice.
  const reuse = await inviteeContext.newPage()
  await reuse.context().clearCookies()
  await reuse.goto(link)
  await reuse.getByRole('button', { name: 'Continue' }).click()
  await expect(reuse.locator('.feedback[role="alert"]')).toContainText(
    'expired or was already used',
  )
  await inviteeContext.close()

  // Back as the super admin: the new person is listed and can be given a role.
  await page.goto('/staff')
  await page.getByRole('link', { name }).click()
  const grant = page.getByRole('region', { name: 'Grant a role' })
  await grant.getByLabel('Role', { exact: true }).selectOption({ label: 'Membership officer' })
  await grant.getByLabel('Reason').fill('E2E onboarding')
  await grant.getByRole('button', { name: 'Grant role' }).click()
  await expect(grant.locator('.feedback[role="status"]')).toHaveText('Role granted.')
  await expect(page.getByRole('region', { name: 'Roles held' })).toContainText('Membership officer')
  await expectAccessible(page)
})

test('a super admin removes a role, then deactivates and reactivates the person', async () => {
  await openInvitee()
  const revoke = page.getByRole('region', { name: 'Remove a role' })
  await revoke.getByLabel('Role to remove').selectOption({ label: 'Membership officer' })
  await revoke.getByLabel('Reason').fill('E2E role change')
  await revoke.getByRole('button', { name: 'Remove role' }).click()
  // The section stays, with its message, once there is nothing left to remove.
  await expect(revoke.locator('.feedback[role="status"]')).toHaveText('Role removed.')
  await expect(revoke).toContainText('They hold no role that can be removed here.')

  const status = page.getByRole('region', { name: 'Staff status' })
  await status.getByLabel('Reason').fill('E2E leave of absence')
  await status.getByRole('button', { name: 'Deactivate' }).click()
  await expect(status.locator('.feedback[role="status"]')).toHaveText('Staff status changed.')
  await expect(page.getByRole('region', { name: 'Grant a role' })).toHaveCount(0)

  await status.getByLabel('Reason').fill('E2E back from leave')
  await status.getByRole('button', { name: 'Reactivate' }).click()
  await expect(status.getByRole('button', { name: 'Deactivate' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Grant a role' })).toBeVisible()
})

test('making someone a super admin takes a second super admin', async ({ browser }) => {
  await openInvitee()
  const proposal = page.getByRole('region', { name: 'Super admin', exact: true })
  await proposal.getByLabel('Reason').fill('E2E second custodian')
  await proposal.getByRole('button', { name: 'Propose making them a super admin' }).click()
  await expect(proposal.locator('.feedback[role="status"]')).toHaveText(
    'Proposal sent. A different super admin must approve it.',
  )

  // The person who proposed it cannot decide it.
  await page.goto('/super-admin-requests')
  const pending = page.getByRole('listitem').filter({ hasText: name })
  await expect(pending).toContainText('Make super admin')
  await expect(pending.getByRole('button', { name: 'Approve' })).toHaveCount(0)

  const second = await (await browser.newContext()).newPage()
  await signIn(second, DEMO.superAdminB.email)
  await enrolAuthenticator(second)
  await second.goto('/super-admin-requests')
  const form = second.getByRole('form', { name: new RegExp(name) })
  await form.getByLabel('Reason').fill('E2E approved by a second custodian')
  await form.getByRole('button', { name: 'Approve' }).click()
  await expect(second.getByText('Request approved.')).toBeVisible()
  await expectAccessible(second)

  await second.goto('/staff')
  await second.getByRole('link', { name }).click()
  await expect(second.getByRole('region', { name: 'Roles held' })).toContainText('Super admin')
  await second.context().close()
})
