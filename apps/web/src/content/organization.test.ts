import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { incompleteFacts, organization, type OrganizationFact } from './organization.ts'

const openQuestions = readFileSync(
  new URL('../../../../docs/OPEN-QUESTIONS.md', import.meta.url),
  'utf8',
)
const facts = Object.entries(organization)

describe('organization content file', () => {
  test.each(facts.filter(([, fact]) => !fact.verified))(
    'unconfirmed fact %s points to a question in docs/OPEN-QUESTIONS.md',
    (_name, fact) => {
      expect(fact.verified).toBe(false)
      if (!fact.verified) {
        expect(openQuestions).toContain(`| ${fact.openQuestion} |`)
      }
    },
  )

  test('every verified fact has a value and cites where it was confirmed', () => {
    expect(incompleteFacts(organization)).toEqual([])
  })

  test('the completeness check catches a confirmed fact with no value or no source', () => {
    const fixture: Record<string, OrganizationFact> = {
      complete: { verified: true, value: 'Karimnagar', source: 'Secretary, by letter' },
      noValue: { verified: true, value: '  ', source: 'Secretary, by letter' },
      noSource: { verified: true, value: 'Karimnagar', source: '' },
      pending: { verified: false, openQuestion: 'O2' },
    }
    expect(incompleteFacts(fixture)).toEqual(['noValue', 'noSource'])
  })

  test('covers every fact the spec forbids inventing', () => {
    expect(Object.keys(organization)).toEqual(
      expect.arrayContaining([
        'registrationNumber',
        'registrationDate',
        'officeAddress',
        'phone',
        'email',
        'impactFigures',
        'testimonials',
        'history',
      ]),
    )
  })
})
