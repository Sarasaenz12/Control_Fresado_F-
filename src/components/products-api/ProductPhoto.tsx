// ===== Foto del producto: ver, subir, cambiar y quitar =====
import { useEffect, useRef, useState } from 'react'
import { ImageOff, Trash2, Upload } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, ConfirmDialog, Spinner } from '../ui'
import { errorMessage } from '../QueryState'
import { PHOTO_ACCEPT, photoError } from '../../domain/productsApi'
import { useProductPhotoQuery, useRemoveProductPhoto, useUploadProductPhoto } from '../../services/queries/products'

/** Dirección temporal de una imagen descargada; se libera al cambiar o al salir. */
function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

export function ProductPhoto({ id, title, hasPhoto }: { id: string; title: string; hasPhoto: boolean }) {
  const { toast } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const photo = useProductPhotoQuery(id, hasPhoto)
  const upload = useUploadProductPhoto(id)
  const remove = useRemoveProductPhoto(id)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const url = useObjectUrl(hasPhoto ? photo.data : undefined)

  const choose = (file: File | undefined) => {
    if (!file) return
    const invalid = photoError(file)
    setError(invalid)
    if (invalid) return
    upload.mutate(file, {
      onSuccess: () => toast({ tone: 'ok', title: 'Foto guardada' }),
      onError: (e) => setError(errorMessage(e)),
    })
  }
  const discard = () => {
    setConfirming(false)
    setError(null)
    remove.mutate(undefined, {
      onSuccess: () => toast({ tone: 'ok', title: 'Foto quitada' }),
      onError: (e) => setError(errorMessage(e)),
    })
  }
  return (
    <Card title="Foto" subtitle="La misma para doctor, técnico y público.">
      <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl bg-canvas">
        {url ? (
          <img src={url} alt={`Foto de ${title}`} className="h-full w-full object-contain" />
        ) : hasPhoto && photo.isPending ? (
          <Spinner label="Cargando foto…" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-ink-3">
            <ImageOff className="h-6 w-6" aria-hidden />
            {hasPhoto ? 'No se pudo cargar la foto' : 'Sin foto'}
          </span>
        )}
      </div>
      {error && (
        <div className="mt-3">
          <Alert tone="bad">{error}</Alert>
        </div>
      )}
      <input
        ref={input}
        type="file"
        hidden
        accept={PHOTO_ACCEPT}
        aria-label="Archivo de la foto"
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = '' // permite volver a elegir el mismo archivo
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" icon={Upload} loading={upload.isPending} onClick={() => input.current?.click()}>
          {hasPhoto ? 'Cambiar foto' : 'Subir foto'}
        </Button>
        {hasPhoto && (
          <Button size="sm" variant="ghost" icon={Trash2} loading={remove.isPending} onClick={() => setConfirming(true)}>
            Quitar
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={discard}
        title="¿Quitar la foto?"
        body="El producto se conserva. Puedes subir otra foto cuando quieras."
        confirmLabel="Quitar foto"
        danger
      />
    </Card>
  )
}
