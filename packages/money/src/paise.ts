declare const paiseBrand: unique symbol

/**
 * An amount of money in integer paise (1 rupee = 100 paise). Always a non-negative safe integer.
 * Direction (debit, credit, refund) is carried separately, never as a sign (ADR-0002).
 */
export type Paise = number & { readonly [paiseBrand]: 'Paise' }

export function isPaise(value: unknown): value is Paise {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
  )
}

/** Validates a value at a trust boundary (JSON, form input, database row) and brands it as Paise. */
export function toPaise(value: unknown): Paise {
  if (typeof value !== 'number') {
    throw new TypeError(`Expected an amount in paise as a number, received ${typeof value}`)
  }
  if (!isPaise(value)) {
    throw new RangeError(`Expected a non-negative safe integer number of paise, received ${value}`)
  }
  return value
}
