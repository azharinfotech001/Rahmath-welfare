import { NotFoundView } from '../../../components/NotFoundView.tsx'

/**
 * Unknown paths under a language. src/proxy.ts rewrites them here with a 404 status (Next.js
 * then adds noindex); this page renders the not-found content itself, so the server sends
 * complete HTML.
 */
export default function UnknownPage() {
  return <NotFoundView />
}
