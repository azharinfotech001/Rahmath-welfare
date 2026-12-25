'use server'

import type { Database } from '@rahmath/shared/database'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import {
  EDITABLE_STATUSES,
  loadApplication,
  requireMember,
  type SignedInMember,
} from '../../../../portal/data.ts'
import { portalFailure } from '../../../../portal/errors.ts'
import {
  formLocale,
  fromFailure,
  type FormState,
  type Translate,
} from '../../../../portal/forms.ts'
import { logServerError } from '../../../../portal/log.ts'
import { portalPath } from '../../../../portal/paths.ts'
import { createServiceClient } from '../../../../portal/service.ts'
import { translator } from '../../../../portal/translate.ts'
import { checkUpload, type UploadCheck } from '../../../../portal/upload.ts'

const BUCKET = 'member-documents'

const kindSchema = z.enum(['photo', 'identity_proof', 'address_proof', 'other'] satisfies Array<
  Database['public']['Enums']['document_kind']
>)
const documentIdSchema = z.uuid()

const UPLOAD_REFUSALS: Readonly<Record<Extract<UploadCheck, { ok: false }>['reason'], string>> = {
  missing: 'portal.errors.fileMissing',
  empty: 'portal.errors.fileEmpty',
  tooLarge: 'portal.errors.fileTooLarge',
  type: 'portal.errors.fileType',
}

const refuse = (t: Translate, key: string): FormState => ({ status: 'error', message: t(key) })

/**
 * Stores one document (ADR-0009). The file's real type comes from its first bytes, never its
 * name or declared type. The row is created as the member, so the database checks ownership,
 * the application's status, type, size and count; the file is then stored, with the service
 * role, at the path the database chose, and confirmed. If any step fails, the earlier ones
 * are undone, so a row never points at a missing file.
 */
export async function uploadDocument(_state: FormState, formData: FormData): Promise<FormState> {
  const locale = formLocale(formData)
  const t = await translator(locale)
  const kind = kindSchema.safeParse(formData.get('kind'))
  if (!kind.success) {
    return refuse(t, 'portal.errors.notFound')
  }
  const file = await checkUpload(formData.get('file'))
  if (!file.ok) {
    return refuse(t, UPLOAD_REFUSALS[file.reason])
  }
  const member = await requireMember(locale)
  const application = await loadApplication(member)
  if (!application || !EDITABLE_STATUSES.has(application.status)) {
    return refuse(t, 'portal.errors.applicationLocked')
  }
  const added = await member.supabase.rpc('add_application_document', {
    application_id: application.id,
    kind: kind.data,
    mime_type: file.mimeType,
    size_bytes: file.sizeBytes,
    sha256: file.sha256,
  })
  if (added.error) {
    const failure = portalFailure(added.error)
    if (failure.messageKey === 'portal.errors.unexpected') {
      logServerError('add document', added.error)
    }
    return fromFailure(failure, t)
  }
  const stored = await storeAndConfirm(member, added.data, file)
  if (!stored) {
    return refuse(t, 'portal.errors.unexpected')
  }
  revalidatePath(portalPath(locale, 'documents'))
  return { status: 'success', message: t('portal.documents.uploaded') }
}

async function storeAndConfirm(
  member: SignedInMember,
  documentId: string,
  file: Extract<UploadCheck, { ok: true }>,
): Promise<boolean> {
  const row = await member.supabase
    .from('member_documents')
    .select('storage_path')
    .eq('id', documentId)
    .single()
  if (row.error) {
    logServerError('read new document', row.error)
    await undoRow(member, documentId)
    return false
  }
  const service = createServiceClient()
  const upload = await service.storage
    .from(BUCKET)
    .upload(row.data.storage_path, file.content, { contentType: file.mimeType, upsert: false })
  if (upload.error) {
    logServerError('store document', upload.error)
    await undoRow(member, documentId)
    return false
  }
  const confirmed = await service.rpc('confirm_document_upload', { document_id: documentId })
  if (confirmed.error) {
    logServerError('confirm document', confirmed.error)
    await undoRow(member, documentId)
    const removed = await service.storage.from(BUCKET).remove([row.data.storage_path])
    if (removed.error) {
      logServerError('remove unconfirmed file', removed.error)
    }
    return false
  }
  return true
}

/** Removes a row whose file could not be stored. If this fails too, submission still refuses it. */
async function undoRow(member: SignedInMember, documentId: string): Promise<void> {
  const { error } = await member.supabase.rpc('remove_application_document', {
    document_id: documentId,
  })
  if (error) {
    logServerError('undo document row', error)
  }
}

/** Removes one of the member's documents while the application can still change. */
export async function removeDocument(_state: FormState, formData: FormData): Promise<FormState> {
  const locale = formLocale(formData)
  const t = await translator(locale)
  const documentId = documentIdSchema.safeParse(formData.get('documentId'))
  if (!documentId.success) {
    return refuse(t, 'portal.errors.notFound')
  }
  const member = await requireMember(locale)
  const removed = await member.supabase.rpc('remove_application_document', {
    document_id: documentId.data,
  })
  if (removed.error) {
    const failure = portalFailure(removed.error)
    if (failure.messageKey === 'portal.errors.unexpected') {
      logServerError('remove document', removed.error)
    }
    return fromFailure(failure, t)
  }
  // The row is gone; the member's file goes with it. A file left behind is unreachable (no row
  // names it) and is logged for clean-up.
  const file = await createServiceClient().storage.from(BUCKET).remove([removed.data])
  if (file.error) {
    logServerError('remove document file', file.error)
  }
  revalidatePath(portalPath(locale, 'documents'))
  return { status: 'success', message: t('portal.documents.removed') }
}
