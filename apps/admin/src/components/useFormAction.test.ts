import { describe, expect, it } from 'vitest'
import { IDLE, type FormState } from '../forms/state.ts'
import { rememberValues } from './useFormAction.ts'

const form = (entries: Record<string, string>) => {
  const data = new FormData()
  for (const [name, value] of Object.entries(entries)) {
    data.set(name, value)
  }
  return data
}

describe('rememberValues', () => {
  const submitted = form({ email: 'a@example.com', password: 'secret', reason: 'Because' })

  it('keeps the listed fields on an error, so a failed submit does not empty the form', async () => {
    const action = async (): Promise<FormState> => ({ status: 'error', messageKey: 'x' })
    const result = await rememberValues(action, ['email', 'reason'])(IDLE, submitted)
    expect(result).toEqual({
      status: 'error',
      messageKey: 'x',
      values: { email: 'a@example.com', reason: 'Because' },
    })
  })

  it('never keeps a field that is not listed, such as a password', async () => {
    const action = async (): Promise<FormState> => ({ status: 'error', messageKey: 'x' })
    const result = await rememberValues(action, ['email'])(IDLE, submitted)
    expect(result.values).toEqual({ email: 'a@example.com' })
  })

  it('leaves a success as it is, so the form clears', async () => {
    const action = async (): Promise<FormState> => ({ status: 'success', messageKey: 'ok' })
    const result = await rememberValues(action, ['email'])(IDLE, submitted)
    expect(result).toEqual({ status: 'success', messageKey: 'ok' })
  })

  it('lets a redirect from the action through', async () => {
    const redirect = new Error('NEXT_REDIRECT')
    const action = async (): Promise<FormState> => {
      throw redirect
    }
    await expect(rememberValues(action, ['email'])(IDLE, submitted)).rejects.toBe(redirect)
  })
})
