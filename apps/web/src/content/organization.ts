/**
 * Every organization fact shown on the website, in one place (plan task 1.6).
 *
 * Spec section 2: do not invent registration details, history, testimonials, impact numbers or
 * addresses. Each fact stays `unconfirmed` and renders as "To be confirmed" until the society
 * supplies it. To publish one, replace it with
 *   { verified: true, value: '…', source: 'who confirmed it, how and when' }.
 * Phone numbers, emails, PIN codes and registration numbers may appear only in this file
 * (enforced by literals.test.ts).
 */

/** Rows in docs/OPEN-QUESTIONS.md that each unconfirmed fact is waiting on. */
export type OpenQuestionId = 'O1' | 'O2' | 'O3' | 'O4' | 'O5' | 'O7' | 'O8' | 'L8'

export interface UnconfirmedFact {
  readonly verified: false
  readonly openQuestion: OpenQuestionId
}

export interface ConfirmedFact {
  readonly verified: true
  readonly value: string
  readonly source: string
}

export type OrganizationFact = UnconfirmedFact | ConfirmedFact

function unconfirmed(openQuestion: OpenQuestionId): UnconfirmedFact {
  return { verified: false, openQuestion }
}

const facts = {
  registeredName: unconfirmed('O1'),
  registrationNumber: unconfirmed('O1'),
  registrationDate: unconfirmed('O1'),
  registrationAct: unconfirmed('O1'),
  officeAddress: unconfirmed('O2'),
  officeHours: unconfirmed('O2'),
  phone: unconfirmed('O3'),
  whatsapp: unconfirmed('O3'),
  email: unconfirmed('O3'),
  committee: unconfirmed('O4'),
  mission: unconfirmed('O5'),
  history: unconfirmed('O5'),
  welfarePrograms: unconfirmed('O5'),
  impactFigures: unconfirmed('O7'),
  testimonials: unconfirmed('O7'),
  bankDetails: unconfirmed('O8'),
  taxExemption: unconfirmed('L8'),
} satisfies Record<string, OrganizationFact>

export type FactName = keyof typeof facts

export const organization: Readonly<Record<FactName, OrganizationFact>> = facts

/** Names of confirmed facts that lack a value or a source; publishing those is not allowed. */
export function incompleteFacts(
  facts: Readonly<Record<string, OrganizationFact>>,
): readonly string[] {
  return Object.entries(facts)
    .filter(([, fact]) => fact.verified && (!fact.value.trim() || !fact.source.trim()))
    .map(([name]) => name)
}
