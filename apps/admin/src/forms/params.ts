/** A page's search parameters as Next.js passes them. */
export type SearchParams = Readonly<Record<string, string | string[] | undefined>>

/** The first value of a search parameter; a repeated parameter keeps only its first value. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
