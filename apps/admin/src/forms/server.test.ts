import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { authErrorState, databaseErrorState } = await import('./server.ts')
const { describeError } = await import('../log.ts')

describe('databaseErrorState', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  afterEach(() => log.mockClear())

  it('says "not allowed" for a permission error without logging it', () => {
    expect(databaseErrorState('grant role', { code: '42501', message: 'x' })).toEqual({
      status: 'error',
      messageKey: 'admin.errors.forbidden',
    })
    expect(log).not.toHaveBeenCalled()
  })

  it('shows a business-rule refusal as written', () => {
    expect(databaseErrorState('grant role', { code: 'P0001', message: 'Already held' })).toEqual({
      status: 'error',
      messageKey: 'admin.errors.refused',
      detail: 'Already held',
    })
    expect(log).not.toHaveBeenCalled()
  })

  it('logs an unexpected failure and shows the generic message', () => {
    expect(databaseErrorState('grant role', { code: '08006', message: 'down' })).toEqual({
      status: 'error',
      messageKey: 'admin.errors.unexpected',
    })
    expect(log).toHaveBeenCalledWith('[admin] grant role', {
      name: undefined,
      code: '08006',
      status: undefined,
      message: 'down',
    })
  })
})

describe('authErrorState', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  afterEach(() => log.mockClear())

  it('maps a known auth code without logging', () => {
    expect(authErrorState('sign-in', { code: 'invalid_credentials' })).toEqual({
      status: 'error',
      messageKey: 'admin.errors.invalidCredentials',
    })
    expect(log).not.toHaveBeenCalled()
  })

  it('logs an unknown auth code', () => {
    expect(authErrorState('sign-in', { code: 'something_new' }).messageKey).toBe(
      'admin.errors.unexpected',
    )
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('describeError', () => {
  it('keeps only the name, code, status and message', () => {
    const error = Object.assign(new Error('boom'), { code: 'E1', status: 500, token: 'secret' })
    expect(describeError(error)).toEqual({
      name: 'Error',
      code: 'E1',
      status: 500,
      message: 'boom',
    })
  })

  it('turns a thrown non-object into a message', () => {
    expect(describeError('plain')).toEqual({ message: 'plain' })
  })
})
