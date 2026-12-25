import { expect, type BrowserContext, type Page } from '@playwright/test'
import type { Database } from '@rahmath/shared/database'
import { createServerClient } from '@supabase/ssr'
import { APPLICANT } from './accounts.ts'
import { localStack } from './stack.ts'

/**
 * The public website with the member portal on, started next to the admin app by
 * playwright.config.ts. Its pages are opened by full address; the admin app is the base URL.
 */
export const WEB_PORT = 3100
export const WEB_URL = `http://localhost:${WEB_PORT}`

export const webPath = (path: string): string => `${WEB_URL}${path}`

/** Signs the test applicant in to the portal with their mobile number and the test code. */
export async function signInToPortal(page: Page): Promise<void> {
  await page.goto(webPath('/en/login'))
  await page.getByLabel('Mobile number').fill(APPLICANT.mobile)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Sign-in code').fill(APPLICANT.otp)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(webPath('/en/portal'))
}

/**
 * The token in the member's QR code, read as the signed-in member through
 * public.my_membership_card(), the same call the card image makes. The card never prints the
 * address, so this is how the test follows the QR code without a camera. The session comes
 * from the browser's own cookies, read by the same library the website uses.
 */
export async function memberCardToken(context: BrowserContext): Promise<string> {
  const stack = localStack()
  const cookies = (await context.cookies(WEB_URL)).map(({ name, value }) => ({ name, value }))
  const member = createServerClient<Database>(stack.apiUrl, stack.publishableKey, {
    cookies: { getAll: () => cookies, setAll: () => undefined },
  })
  const { data, error } = await member.rpc('my_membership_card')
  if (error) {
    throw error
  }
  const token = data[0]?.card_token
  if (!token) {
    throw new Error('The signed-in applicant has no membership card')
  }
  return token
}
