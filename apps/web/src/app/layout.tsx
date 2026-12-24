import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
}

// The <html> element lives in [locale]/layout.tsx, which knows the language and direction.
// This pass-through layout exists so that app/not-found.tsx has a parent.
export default function RootLayout({ children }: Props) {
  return children
}
