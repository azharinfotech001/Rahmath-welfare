import type { MetadataRoute } from 'next'
import { getEnvironment } from '../env.ts'
import { buildSitemap } from '../site/sitemap.ts'

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(getEnvironment().siteUrl)
}
