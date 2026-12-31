import { put } from '@vercel/blob'
import { NextRequest } from 'next/server'
import { err, ok } from '@/lib/api-response'
import { requirePublisher } from '@/lib/auth'

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_BYTES = 4 * 1024 * 1024

export async function POST(req: NextRequest) {
  const auth = await requirePublisher(req)
  if (!auth.ok) return err(auth.message, auth.status)
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return err('Upload indisponível: use a URL da capa ou configure o Blob.', 503)
  }
  try {
    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File) || file.size <= 0) return err('Anexe a foto de capa', 400)
    if (file.size > MAX_BYTES) return err('A capa deve ter até 4 MB', 413)
    const type = file.type || 'image/jpeg'
    if (!ALLOWED.has(type)) return err('Use JPG, PNG ou WEBP', 400)
    const safeName = (file.name || 'capa.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80)
    const blob = await put(`jornal/${safeName}`, file, {
      access: 'public',
      addRandomSuffix: true,
      contentType: type,
    })
    return ok({ url: blob.url })
  } catch (error) {
    return err(error instanceof Error ? error.message : 'Falha no upload da capa', 400)
  }
}
