import 'server-only'
import { getImageProvenance, isCloudflareImageId } from '@/lib/cloudflare/images'

export const EVIDENCE_UNAVAILABLE = 'No pudimos verificar los documentos. Conserva los adjuntos y vuelve a intentarlo.'
const INVALID = 'El documento debe ser una imagen privada de tu cuenta.'

export async function validateBadgeEvidence(ids: unknown, userId: string): Promise<string | null> {
  if (!Array.isArray(ids) || ids.length > 5 || !ids.every(isCloudflareImageId) || new Set(ids).size !== ids.length) {
    return 'Adjunta hasta cinco documentos válidos y diferentes.'
  }
  for (const id of ids) {
    try {
      const image = await getImageProvenance(id, { reportUnavailable: true })
      if (image && !image.ready) return EVIDENCE_UNAVAILABLE
      if (!image || image.uploadedBy !== userId || !image.requiresSignature ||
          (image.source !== null && image.source !== 'badge-evidence')) return INVALID
    } catch {
      return EVIDENCE_UNAVAILABLE
    }
  }
  return null
}
