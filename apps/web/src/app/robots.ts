import type { MetadataRoute } from 'next'
import { getEnvironment } from '../env.ts'
import { buildRobots } from '../site/sitemap.ts'

export default function robots(): MetadataRoute.Robots {
  const { siteUrl, isIndexable } = getEnvironment()
  return buildRobots(siteUrl, isIndexable)
}
