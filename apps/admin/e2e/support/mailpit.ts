import { z } from 'zod'

/** Reads the invitation email from the local stack's Mailpit (http://127.0.0.1:54324). */
const ATTEMPTS = 20
const WAIT_MS = 500

const searchSchema = z.object({
  messages: z.array(z.object({ ID: z.string() })).default([]),
})
const messageSchema = z.object({ HTML: z.string().default('') })

async function getJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Mailpit answered ${response.status} for ${url}`)
  }
  return schema.parse(await response.json())
}

export async function invitationLink(mailpitUrl: string, email: string): Promise<string> {
  const query = encodeURIComponent(`to:"${email}"`)
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const found = await getJson(`${mailpitUrl}/api/v1/search?query=${query}`, searchSchema)
    const id = found.messages[0]?.ID
    if (id) {
      const message = await getJson(`${mailpitUrl}/api/v1/message/${id}`, messageSchema)
      const href = message.HTML.match(/href="([^"]*\/auth\/confirm\?[^"]*)"/)?.[1]
      if (!href) {
        throw new Error('The invitation email has no link to /auth/confirm')
      }
      return href.replaceAll('&amp;', '&')
    }
    await new Promise((resolve) => setTimeout(resolve, WAIT_MS))
  }
  throw new Error(`No invitation email reached ${email}`)
}
