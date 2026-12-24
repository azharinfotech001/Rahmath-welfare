import { toPaise, type Paise } from './paise.ts'

const PAISE_PER_RUPEE = 100
const RUPEE_SYMBOL = '₹'
const LEADING_SYMBOL = /^₹\s*/
// Zero, plain digits without a leading zero, or Indian grouping (last three digits, then pairs,
// starting with a non-zero digit): 0, 1234, 12,34,567. Optional one or two decimal places.
const AMOUNT_PATTERN = /^(?:0|[1-9]\d*|[1-9]\d?(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/
const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER)
// The longest valid input ("₹ 9,00,71,99,25,47,409.91") is 25 characters.
const MAX_INPUT_LENGTH = 32

function describeInput(input: string): string {
  return input.length > MAX_INPUT_LENGTH ? `${input.slice(0, MAX_INPUT_LENGTH)}…` : input
}

function groupIndian(rupeeDigits: string): string {
  if (rupeeDigits.length <= 3) {
    return rupeeDigits
  }
  const lastThree = rupeeDigits.slice(-3)
  const leading = rupeeDigits.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')
  return `${leading},${lastThree}`
}

/**
 * Formats paise as Indian rupees with lakh/crore grouping and Western digits, for example
 * 12345678 -> "₹1,23,456.78". Deterministic: it does not depend on the runtime's Intl data, so
 * browsers, Hermes and PDF renderers print identical text. Uses integer arithmetic only.
 */
export function formatINR(amount: Paise): string {
  const paise = toPaise(amount)
  const fraction = paise % PAISE_PER_RUPEE
  const rupees = (paise - fraction) / PAISE_PER_RUPEE
  return `${RUPEE_SYMBOL}${groupIndian(String(rupees))}.${String(fraction).padStart(2, '0')}`
}

/**
 * Parses a rupee amount typed by a person ("₹1,23,456.78", "1234", "60,000.5") into paise
 * without floating-point arithmetic. Rejects negative amounts, more than two decimal places,
 * Western thousands grouping (ambiguous for Indian users) and amounts beyond the safe range.
 */
export function parseINR(input: string): Paise {
  const text = input.trim().replace(LEADING_SYMBOL, '')
  if (text.length > MAX_INPUT_LENGTH || !AMOUNT_PATTERN.test(text)) {
    throw new RangeError(`Not a valid rupee amount: "${describeInput(input)}"`)
  }
  const digits = text.replaceAll(',', '')
  const point = digits.indexOf('.')
  const rupeeDigits = point === -1 ? digits : digits.slice(0, point)
  const fractionDigits = point === -1 ? '00' : digits.slice(point + 1).padEnd(2, '0')
  const paise = BigInt(`${rupeeDigits}${fractionDigits}`)
  if (paise > MAX_SAFE_PAISE) {
    throw new RangeError(`Rupee amount is too large: "${describeInput(input)}"`)
  }
  return toPaise(Number(paise))
}
