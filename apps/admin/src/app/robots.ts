import type { MetadataRoute } from 'next'

/** The staff app is never crawled; every response also carries X-Robots-Tag: noindex. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } }
}
