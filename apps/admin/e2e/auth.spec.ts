import { expect, test } from '@playwright/test'
import { DEMO } from './support/accounts.ts'
import { enrolAuthenticator, expectAccessible, signIn } from './support/session.ts'

test.describe.configure({ mode: 'serial' })

test('a wrong password is refused without saying whether the account exists', async ({ page }) => {
  await page.goto('/sign-in')
  await expectAccessible(page)
  await page.getByLabel('Email address').fill(DEMO.auditor.email)
  await page.getByLabel('Password').fill('NotThePassword1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.locator('.feedback[role="alert"]')).toHaveText(
    'The email address or password is not correct.',
  )
  await expect(page).toHaveURL(/\/sign-in$/)
  // The email address is kept for another try; the password never is.
  await expect(page.getByLabel('Email address')).toHaveValue(DEMO.auditor.email)
  await expect(page.getByLabel('Password')).toHaveValue('')
})

test('an auditor sets up an authenticator, then can read but not change staff records', async ({
  page,
}) => {
  await signIn(page, DEMO.auditor.email)
  await expectAccessible(page)

  // A password alone opens nothing: staff pages send the person back to the authenticator step.
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/mfa\?next=%2Fstaff$/)
  await expect(page.getByText(DEMO.superAdminA.name)).toHaveCount(0)

  await enrolAuthenticator(page)
  await expect(page).toHaveURL(/\/staff$/)
  await expect(page.getByRole('heading', { name: 'Staff', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Invite staff' })).toHaveCount(0)
  await expectAccessible(page)

  await page.getByRole('link', { name: DEMO.superAdminA.name }).click()
  await expect(page.getByRole('heading', { name: DEMO.superAdminA.name })).toBeVisible()
  await expect(page.getByText('You can see this record but not change it.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Grant role' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Your roles' })).toContainText('Auditor')
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/sign-in$/)
})
