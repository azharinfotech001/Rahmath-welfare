import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { APPLICANT, DEMO } from './support/accounts.ts'
import { memberCardToken, signInToPortal, webPath } from './support/portal.ts'
import { enrolAuthenticator, expectAccessible, signIn } from './support/session.ts'

// Phase 3 journey across both apps: an applicant registers in the member portal; a membership
// officer opens the document, asks for more information, verifies and approves; the card's QR
// check says active, and suspension turns it to not active. Needs a fresh seed (`pnpm db:reset`):
// the applicant can join once. Each test walks a whole stage, so each gets more than 30 s.
test.describe.configure({ mode: 'serial', timeout: 60_000 })

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
const CARD_WIDTH = 856
const MINIMAL_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
)
// A Windows program renamed to look like a PDF: the name and type say PDF, the bytes do not.
const RENAMED_PROGRAM = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(510, 0x90)])

let applicantContext: BrowserContext
let applicant: Page
let officer: Page
let scanner: Page
let reference = ''
let memberNo = ''
let verifyAddress = ''

test.beforeAll(async ({ browser }) => {
  applicantContext = await browser.newContext()
  applicant = await applicantContext.newPage()
  officer = await (await browser.newContext()).newPage()
  // Whoever scans the card has no account with the society.
  scanner = await (await browser.newContext()).newPage()
})
test.afterAll(async () => {
  await Promise.all([
    applicantContext.close(),
    officer.context().close(),
    scanner.context().close(),
  ])
})

const chooseFile = (page: Page, name: string, buffer: Buffer): Promise<void> =>
  page.getByLabel('File').setInputFiles({ name, mimeType: 'application/pdf', buffer })

test('an applicant signs in with their mobile number and sends an application', async () => {
  await signInToPortal(applicant)
  await expect(
    applicant.getByText('You have not started an application yet.'),
    'The test applicant has applied before: run pnpm db:reset',
  ).toBeVisible()

  await applicant.goto(webPath('/en/portal/application'))
  await applicant.getByLabel('Full name', { exact: true }).fill(APPLICANT.name)
  await applicant.getByLabel('Date of birth', { exact: true }).fill('1990-04-15')
  await applicant.getByLabel('Address', { exact: true }).fill('DEMO 1-2-3, Test Street, Karimnagar')
  await applicant.getByLabel('District', { exact: true }).selectOption('Karimnagar')
  await applicant.getByLabel('PIN code', { exact: true }).fill('505001')
  await applicant.getByLabel('Occupation', { exact: true }).fill('Tailor')
  await applicant.getByRole('button', { name: 'Save and continue' }).click()
  await expect(applicant).toHaveURL(webPath('/en/portal/documents'))
  await expectAccessible(applicant)

  // The content decides, not the name: a renamed program is refused by the server.
  await chooseFile(applicant, 'identity.pdf', RENAMED_PROGRAM)
  await applicant.getByRole('button', { name: 'Upload' }).click()
  await expect(
    applicant.getByText('Only JPEG, PNG and PDF files can be uploaded.', { exact: false }),
  ).toBeVisible()
  // A file over the limit is stopped in the browser before it is sent.
  await chooseFile(
    applicant,
    'large.pdf',
    Buffer.concat([MINIMAL_PDF, Buffer.alloc(MAX_DOCUMENT_BYTES)]),
  )
  await applicant.getByRole('button', { name: 'Upload' }).click()
  await expect(applicant.getByText('Files must be 5 MB or smaller.')).toBeVisible()
  await expect(applicant.getByText('You have not uploaded any documents yet.')).toBeVisible()

  await chooseFile(applicant, 'identity.pdf', MINIMAL_PDF)
  await applicant.getByRole('button', { name: 'Upload' }).click()
  await expect(applicant.getByText('Document uploaded.')).toBeVisible()

  await applicant.getByRole('link', { name: 'Continue to the declaration' }).click()
  await applicant.getByRole('button', { name: 'Send my application' }).click()
  await expect(applicant.getByText('Tick the box to agree to the declaration.')).toBeVisible()
  await applicant.getByLabel('I have read this declaration and I agree to it.').check()
  await applicant.getByRole('button', { name: 'Send my application' }).click()

  const sent = applicant.getByText(/Your reference is RWS-A-\d{4}-\d{6}\./)
  await expect(sent).toBeVisible()
  reference = /RWS-A-\d{4}-\d{6}/.exec((await sent.textContent()) ?? '')?.[0] ?? ''
  expect(reference).not.toBe('')
  await expect(applicant.getByText('Sent: waiting for a membership officer')).toBeVisible()
})

test('a membership officer opens the document, asks for more information, verifies and approves', async () => {
  await signIn(officer, DEMO.membershipOfficer.email)
  await enrolAuthenticator(officer)
  await officer.getByRole('link', { name: 'Applications' }).click()
  await expect(officer.getByRole('heading', { name: 'Membership applications' })).toBeVisible()
  await expectAccessible(officer)

  await officer.getByRole('link', { name: reference }).click()
  await expect(officer.getByRole('main')).toContainText(APPLICANT.name)
  await expect(officer.getByRole('region', { name: "Applicant's details" })).toContainText(
    '+919000000004',
  )
  // Nothing can be approved while the identity document is unchecked.
  await expect(officer.getByRole('button', { name: 'Approve application' })).toHaveCount(0)
  await expectAccessible(officer)

  // The document opens only through the admin app, which records the access first.
  const href = await officer.getByRole('link', { name: /Open document/ }).getAttribute('href')
  expect(href).toMatch(/^\/documents\/[0-9a-f-]{36}$/)
  const response = await officer.request.get(href ?? '')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('application/pdf')
  expect(response.headers()['cache-control']).toContain('no-store')
  expect(response.headers()['x-content-type-options']).toBe('nosniff')
  // The file keeps its own policy: nothing in it may load or run, and no page may frame it.
  expect(response.headers()['content-security-policy']).toBe(
    "default-src 'none'; frame-ancestors 'none'",
  )
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-')
  // Without a staff session the same address gives sign-in, never the file.
  const signedOut = await scanner.request.get(new URL(href ?? '', officer.url()).toString(), {
    maxRedirects: 0,
  })
  expect(signedOut.status()).toBe(303)
  expect(signedOut.headers()['location']).toContain('/sign-in')
  expect((await signedOut.body()).includes(Buffer.from('%PDF-'))).toBe(false)

  await officer.getByRole('button', { name: 'Start review' }).click()
  await expect(officer.getByText('The review has started.', { exact: true })).toBeVisible()

  // The officer asks for more information; the applicant reads the request, answers and sends again.
  const request = officer.getByRole('region', { name: 'Ask the applicant for more information' })
  await request.getByLabel('Reason').fill('DEMO e2e: please confirm your occupation')
  await request.getByRole('button', { name: 'Send request' }).click()
  await expect(
    officer.getByText('The request was sent to the applicant.', { exact: true }),
  ).toBeVisible()

  await applicant.goto(webPath('/en/portal'))
  await expect(applicant.getByText('The society needs more information from you')).toBeVisible()
  await expect(applicant.getByText('DEMO e2e: please confirm your occupation')).toBeVisible()
  await applicant.getByRole('link', { name: 'Update your application' }).click()
  await applicant.getByLabel('Occupation', { exact: true }).fill('Tailor (own shop)')
  await applicant.getByRole('button', { name: 'Save and continue' }).click()
  await applicant.getByRole('link', { name: 'Continue to the declaration' }).click()
  await applicant.getByLabel('I have read this declaration and I agree to it.').check()
  await applicant.getByRole('button', { name: 'Send my application' }).click()
  await expect(applicant.getByText('Sent: waiting for a membership officer')).toBeVisible()

  // Reloaded, the officer's page no longer reports the request: the application has moved on.
  await officer.reload()
  await expect(officer.getByText('The request was sent to the applicant.')).toHaveCount(0)
  await expect(officer.getByRole('main')).toContainText('Tailor (own shop)')
  await officer.getByRole('button', { name: 'Start review' }).click()
  await expect(officer.getByText('The review has started.', { exact: true })).toBeVisible()
  await officer.getByRole('button', { name: 'Verify', exact: true }).click()
  await expect(officer.getByText('The document is verified.', { exact: true })).toBeVisible()
  await officer.getByRole('button', { name: 'Approve application' }).click()

  const approved = officer.getByText(/The member ID is RWS-M-\d{6}\./)
  await expect(approved).toBeVisible()
  memberNo = /RWS-M-\d{6}/.exec((await approved.textContent()) ?? '')?.[0] ?? ''
  expect(memberNo).not.toBe('')
  await expect(officer.getByRole('region', { name: 'History' })).toContainText(
    'Application approved',
  )
  // Officers cannot read colleagues' staff profiles, but History still names who acted.
  await expect(officer.getByRole('region', { name: 'History' })).toContainText(
    DEMO.membershipOfficer.name,
  )
})

test('the member sees their card, and its QR check says the membership is active', async () => {
  await applicant.goto(webPath('/en/portal'))
  await expect(applicant.getByText(memberNo)).toBeVisible()
  await applicant.goto(webPath('/en/portal/card'))
  const card = applicant.getByRole('img', { name: `Membership card of ${APPLICANT.name}` })
  await expect(card).toBeVisible()
  await expect
    .poll(() => card.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(CARD_WIDTH)
  await expectAccessible(applicant)

  verifyAddress = webPath(`/en/verify/${await memberCardToken(applicantContext)}`)
  await scanner.goto(verifyAddress)
  await expect(
    scanner.getByText('This is an active member of Rahmath Welfare Society.'),
  ).toBeVisible()
  await expect(scanner.getByText(memberNo)).toBeVisible()
  await expect(scanner.getByText(APPLICANT.firstName, { exact: true })).toBeVisible()
  // Only the first name is shown to whoever scans the card.
  await expect(scanner.getByText(APPLICANT.name)).toHaveCount(0)
  await expectAccessible(scanner)
})

test('a suspended membership checks as not active until it is reinstated', async () => {
  await officer.getByRole('link', { name: 'Members' }).click()
  await officer.getByRole('link', { name: memberNo }).click()
  const suspend = officer.getByRole('region', { name: 'Suspend the membership' })
  await suspend.getByLabel('Reason').fill('DEMO e2e: membership dues under review')
  await suspend.getByRole('button', { name: 'Suspend membership' }).click()
  await expect(officer.getByText('The membership is suspended.', { exact: true })).toBeVisible()

  await scanner.goto(verifyAddress)
  await expect(scanner.getByText('This membership is not active.')).toBeVisible()
  await applicant.goto(webPath('/en/portal/card'))
  await expect(
    applicant.getByText('Your membership is not active, so your card cannot be shown.'),
  ).toBeVisible()

  const reinstate = officer.getByRole('region', { name: 'Reinstate the membership' })
  await reinstate.getByLabel('Reason').fill('DEMO e2e: dues confirmed')
  await reinstate.getByRole('button', { name: 'Reinstate membership' }).click()
  await expect(officer.getByText('The membership is reinstated.', { exact: true })).toBeVisible()

  await scanner.goto(verifyAddress)
  await expect(
    scanner.getByText('This is an active member of Rahmath Welfare Society.'),
  ).toBeVisible()
})
