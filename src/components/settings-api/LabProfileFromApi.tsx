// ===== Configuración › Papeles: nombre, logo y contacto de VANTIA en la factura y los tickets, y a dónde le transfieren =====
// Un cambio vale para los papeles que se saquen después; las facturas ya sacadas quedan como salieron.
import { useRef, useState } from 'react'
import { ImageOff, Upload } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Field } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { useObjectUrl } from '../useObjectUrl'
import { labProfileBody, labProfileErrors, toLabProfileDraft, type LabImage, type LabProfileApi, type LabProfileDraft } from '../../domain/papersApi'
import { PHOTO_ACCEPT } from '../../domain/productsApi'
import { useLabImageQuery, useLabProfileQuery, useSaveLabProfile, useUploadLabImage } from '../../services/queries/papers'

export function LabProfileFromApi() {
  const query = useLabProfileQuery()
  return (
    <QueryState query={query} isEmpty={() => false} loadingLabel="Cargando datos…">
      {(profile) => (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
          <ProfileForm profile={profile} />
          <div className="space-y-4">
            <ImageCard image="logo" exists={profile.hasLogo} />
            <ImageCard image="transfer-qr" exists={profile.hasTransferQr} />
          </div>
        </div>
      )}
    </QueryState>
  )
}

const FIELDS: { field: keyof LabProfileDraft; label: string; type?: string }[] = [
  { field: 'name', label: 'Nombre' },
  { field: 'phone', label: 'Celular', type: 'tel' },
  { field: 'email', label: 'Correo', type: 'email' },
  { field: 'address', label: 'Dirección' },
]

function ProfileForm({ profile }: { profile: LabProfileApi }) {
  const { toast } = useApp()
  const [draft, setDraft] = useState(() => toLabProfileDraft(profile))
  const [submitted, setSubmitted] = useState(false)
  const save = useSaveLabProfile()
  const errors = submitted ? labProfileErrors(draft) : {}
  const set = (field: keyof LabProfileDraft, value: string) => setDraft({ ...draft, [field]: value })
  const submit = () => {
    setSubmitted(true)
    if (Object.keys(labProfileErrors(draft)).length > 0) return
    save.mutate(labProfileBody(draft), { onSuccess: () => toast({ tone: 'ok', title: 'Datos guardados' }) })
  }
  return (
    <Card title="Datos de VANTIA" subtitle="Salen en la factura y en los tickets. Lo que dejes vacío no sale.">
      <div className="space-y-4">
        {save.isError && <Alert tone="bad">{errorMessage(save.error)}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map(({ field, label, type }) => (
            <Field key={field} label={label} error={errors[field]} required={field === 'name'}>
              <input className="input" type={type ?? 'text'} value={draft[field]} onChange={(e) => set(field, e.target.value)} />
            </Field>
          ))}
        </div>
        <Field label="Nota al pie de la factura" error={errors.footerNote}>
          <textarea className="input min-h-20" value={draft.footerNote} onChange={(e) => set('footerNote', e.target.value)} />
        </Field>
        <Field
          label="Llave o cuenta para transferir"
          hint="No sale en los papeles: la ven tus clientes al enviar un pedido y en el correo."
          error={errors.transferKey}
        >
          <input className="input" value={draft.transferKey} onChange={(e) => set('transferKey', e.target.value)} />
        </Field>
        <Button variant="primary" onClick={submit} loading={save.isPending}>
          Guardar
        </Button>
      </div>
    </Card>
  )
}

const IMAGES: Record<LabImage, { title: string; subtitle: string; noun: string; alt: string }> = {
  logo: { title: 'Logo', subtitle: 'Imagen PNG o JPEG. Los tickets se imprimen en negro.', noun: 'logo', alt: 'Logo de VANTIA' },
  'transfer-qr': {
    title: 'Código QR',
    subtitle: 'Imagen PNG o JPEG. Tus clientes lo ven al enviar un pedido y en el correo.',
    noun: 'código QR',
    alt: 'Código QR para transferir',
  },
}

function ImageCard({ image, exists }: { image: LabImage; exists: boolean }) {
  const { toast } = useApp()
  const { title, subtitle, noun, alt } = IMAGES[image]
  const input = useRef<HTMLInputElement>(null)
  const saved = useLabImageQuery(image, exists)
  const upload = useUploadLabImage()
  const url = useObjectUrl(exists ? saved.data : undefined)
  return (
    <Card title={title} subtitle={subtitle}>
      <div className="space-y-3">
        {upload.isError && <Alert tone="bad">{errorMessage(upload.error)}</Alert>}
        <div className="flex h-32 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-3">
          {url ? (
            <img src={url} alt={alt} className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-ink-3">
              <ImageOff className="h-6 w-6" aria-hidden />
              Sin {noun}
            </span>
          )}
        </div>
        <Button size="sm" icon={Upload} loading={upload.isPending} onClick={() => input.current?.click()}>
          {exists ? 'Cambiar' : 'Subir'} {noun}
        </Button>
        <input
          ref={input}
          type="file"
          className="hidden"
          aria-label={`Archivo del ${noun}`}
          accept={PHOTO_ACCEPT}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = '' // permite volver a elegir el mismo archivo
            if (file) upload.mutate({ image, file }, { onSuccess: () => toast({ tone: 'ok', title: `${title} guardado` }) })
          }}
        />
      </div>
    </Card>
  )
}
