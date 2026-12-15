import { useEffect, useRef, useState } from 'react'
import { FileUp, PenLine, FileText, UploadCloud, ChevronRight, Sheet, Image as ImageIcon, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Alert, Button, Modal, cx } from '../ui'
import { activateOnKey } from '../focus'
import { DEMO_DOCS } from '../../services/integrations'
import { OrderForm } from './OrderForm'
import { materializePatient } from '../../domain/orderForm'

// ================= Nueva orden =================
export function NewOrderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act, syncing, connection } = useApp()
  const [mode, setMode] = useState<'pick' | 'upload' | 'manual'>('pick')
  useEffect(() => {
    if (open) setMode('pick')
  }, [open])
  const offline = connection === 'offline'
  if (mode === 'manual') return <ManualOrderModal open={open} onClose={onClose} onBack={() => setMode('pick')} />
  if (mode === 'upload') return <UploadModal open={open} onClose={onClose} onBack={() => setMode('pick')} />
  const opts = [
    {
      id: 'sync',
      icon: Sheet,
      title: 'Sincronizar desde VANTIA',
      body: 'Consulta Google Sheets y el correo de órdenes. Crea las órdenes pagadas o parcialmente pagadas y actualiza las existentes.',
      disabled: offline,
    },
    {
      id: 'upload',
      icon: FileUp,
      title: 'Cargar PDF o fotografía',
      body: 'Extrae automáticamente los datos del documento. Si algo no se puede leer, irá a revisión documental.',
      disabled: offline,
    },
    { id: 'manual', icon: PenLine, title: 'Registro manual', body: 'Completa un formulario con los datos de la orden y sus procedimientos.', disabled: false },
  ]
  return (
    <Modal open={open} onClose={onClose} title="Nueva orden" subtitle="Selecciona cómo quieres registrar la orden" size="md">
      {offline && (
        <div className="mb-3">
          <Alert tone="warn" title="Sin conexión">
            La sincronización y el procesamiento de documentos requieren conexión. Puedes usar el registro manual.
          </Alert>
        </div>
      )}
      <div className="space-y-2.5">
        {opts.map((o) => (
          <button
            key={o.id}
            disabled={o.disabled || (o.id === 'sync' && syncing)}
            onClick={async () => {
              if (o.id === 'sync') {
                onClose()
                await act.runSync(true)
                go('/integraciones')
              } else setMode(o.id as 'upload' | 'manual')
            }}
            className="flex w-full items-start gap-4 rounded-2xl border border-line p-4 text-left transition hover:border-brand hover:bg-brand-50/40 disabled:opacity-50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
              {o.id === 'sync' && syncing ? <Loader2 className="h-5 w-5 animate-spin" /> : <o.icon className="h-5 w-5" />}
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{o.title}</span>
              <span className="mt-0.5 block text-xs text-ink-2">{o.body}</span>
            </span>
            <ChevronRight className="mt-3 h-4 w-4 text-ink-3" />
          </button>
        ))}
      </div>
    </Modal>
  )
}

function UploadModal({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack: () => void }) {
  const { act } = useApp()
  const [state, setState] = useState<'idle' | 'processing' | 'done' | 'error'>('idle')
  const [file, setFile] = useState<{ name: string; kind: 'pdf' | 'foto' } | null>(null)
  const [result, setResult] = useState<{ orderId?: string; reviewId?: string; detail?: string }>({})
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const run = async (name: string, kind: 'pdf' | 'foto') => {
    setFile({ name, kind })
    setState('processing')
    setErr('')
    try {
      const r = await act.processDocument(name, kind)
      setResult(r.order ? { orderId: r.order.id } : { reviewId: r.review!.id, detail: r.review!.issueDetail })
      setState('done')
    } catch (e) {
      setErr((e as Error).message)
      setState('error')
    }
  }
  const onFile = (f?: File) => {
    if (!f) return
    if (!/pdf|image/.test(f.type) && !/\.(pdf|jpe?g|png|heic)$/i.test(f.name)) {
      setErr('Formato no admitido. Usa PDF, JPG o PNG.')
      setState('error')
      return
    }
    void run(f.name, f.type.includes('pdf') || f.name.endsWith('.pdf') ? 'pdf' : 'foto')
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cargar PDF o fotografía"
      subtitle="El número de orden es el identificador principal de asociación"
      size="md"
      footer={
        state === 'done' ? (
          <>
            <Button
              onClick={() => {
                setState('idle')
                setFile(null)
              }}
            >
              Cargar otro
            </Button>
            {result.orderId ? (
              <Button
                variant="primary"
                onClick={() => {
                  onClose()
                  go('/ordenes/' + result.orderId)
                }}
              >
                Abrir orden {result.orderId}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  onClose()
                  go('/ordenes/revision/' + result.reviewId)
                }}
              >
                Revisar documento
              </Button>
            )}
          </>
        ) : (
          <Button variant="ghost" onClick={onBack}>
            Volver
          </Button>
        )
      }
    >
      {state === 'processing' && (
        <div className="py-10 text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
          <p className="mt-4 font-semibold">Procesando {file?.name}</p>
          <p className="mt-1 text-sm text-ink-2">Leyendo el documento y extrayendo la información…</p>
        </div>
      )}
      {state === 'done' &&
        (result.orderId ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-ok" />
            <p className="mt-3 text-lg font-semibold">Orden {result.orderId} creada automáticamente</p>
            <p className="mt-1 text-sm text-ink-2">
              El documento era legible y la orden se identificó correctamente, por lo que no requiere revisión manual. El PDF original quedó guardado en la
              orden.
            </p>
          </div>
        ) : (
          <div className="py-6 text-center">
            <AlertTriangle className="mx-auto h-11 w-11 text-warn" />
            <p className="mt-3 text-lg font-semibold">Enviado a revisión documental</p>
            <p className="mt-1 text-sm text-ink-2">{result.detail} No se inventó ningún dato faltante.</p>
          </div>
        ))}
      {(state === 'idle' || state === 'error') && (
        <>
          {state === 'error' && (
            <div className="mb-3">
              <Alert tone="bad" title="No se pudo procesar">
                {err}
              </Alert>
            </div>
          )}
          <div
            role="button"
            tabIndex={0}
            aria-label="Seleccionar un documento"
            onKeyDown={activateOnKey(() => input.current?.click())}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              onFile(e.dataTransfer.files[0])
            }}
            onClick={() => input.current?.click()}
            className={cx(
              'flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition',
              drag ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/50',
            )}
          >
            <UploadCloud className="h-9 w-9 text-brand" />
            <p className="mt-2 font-semibold">Arrastra un archivo o toca para seleccionarlo</p>
            <p className="text-xs text-ink-3">PDF, JPG o PNG · también puedes tomar una foto desde el celular</p>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
          <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-3">Documentos de demostración</p>
          <div className="space-y-2">
            {DEMO_DOCS.map((d) => (
              <button
                key={d.fileName}
                onClick={() => run(d.fileName, d.kind)}
                className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand hover:bg-brand-50/40"
              >
                {d.kind === 'pdf' ? <FileText className="h-5 w-5 text-brand" /> : <ImageIcon className="h-5 w-5 text-brand" />}
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{d.label}</span>
                  <span className="block text-xs text-ink-3">{d.description}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Modal>
  )
}

function ManualOrderModal({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack: () => void }) {
  const { s, act, toast } = useApp()
  return (
    <Modal open={open} onClose={onClose} title="Registro manual de orden" subtitle="Los campos marcados con * son obligatorios" size="lg">
      <OrderForm
        s={s}
        submitLabel="Crear orden"
        onCancel={onBack}
        onSubmit={(o) => {
          const { order, newPatient } = materializePatient(s, o)
          if (newPatient) act.addPatient(newPatient)
          act.createOrder(order, 'Registro manual mediante formulario')
          toast({ tone: 'ok', title: `Orden ${order.id} creada` })
          onClose()
          go('/ordenes/' + order.id)
        }}
      />
    </Modal>
  )
}
