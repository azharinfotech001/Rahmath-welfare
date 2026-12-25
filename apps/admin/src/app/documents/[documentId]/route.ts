import { z } from 'zod'
import { requireAal2 } from '../../../auth/staff.ts'
import { logServerError } from '../../../log.ts'
import {
  canReadMembership,
  documentResponseHeaders,
  isDocumentMimeType,
} from '../../../membership/rules.ts'
import { createServiceClient } from '../../../supabase/service.ts'

type Context = {
  readonly params: Promise<{ documentId: string }>
}

const BUCKET = 'member-documents'
const INSUFFICIENT_PRIVILEGE = '42501'
const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}

const plain = (status: number): Response => new Response(null, { status, headers: PRIVATE_HEADERS })

/**
 * Opens one member document for membership staff (ADR-0009). The access is recorded first, as
 * the signed-in staff member, by public.log_document_access(), which checks the role again and
 * returns the file's path; only then is the file read with the service role. Staff cannot read
 * the bucket themselves, so every opening is in document_access_log.
 */
export async function GET(_request: Request, { params }: Context): Promise<Response> {
  const { documentId } = await params
  if (!z.uuid().safeParse(documentId).success) {
    return plain(404)
  }
  const { supabase, staff } = await requireAal2()
  if (!staff?.isActive || !canReadMembership(staff)) {
    return plain(403)
  }

  const document = await supabase
    .from('member_documents')
    .select('mime_type, uploaded_at')
    .eq('id', documentId)
    .maybeSingle()
  if (document.error) {
    logServerError('read member document', document.error)
    return plain(500)
  }
  const mimeType = document.data?.mime_type
  if (!document.data?.uploaded_at || !mimeType || !isDocumentMimeType(mimeType)) {
    return plain(404)
  }

  const access = await supabase.rpc('log_document_access', { document_id: documentId })
  if (access.error) {
    if (access.error.code === INSUFFICIENT_PRIVILEGE) {
      return plain(403)
    }
    logServerError('log document access', access.error)
    return plain(500)
  }

  const file = await createServiceClient().storage.from(BUCKET).download(access.data)
  if (file.error) {
    logServerError('download member document', file.error)
    return plain(500)
  }
  return new Response(file.data, { headers: documentResponseHeaders(mimeType) })
}
