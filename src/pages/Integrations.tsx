// ===== Integración y sincronización (simulada) =====
import React, { useState } from 'react'
import {
  RefreshCw,
  RotateCw,
  Sheet,
  Code2,
  Mail,
  FilePlus2,
  FileCheck2,
  FileQuestion,
  AlertOctagon,
  Clock,
  Zap,
  PlugZap,
  CheckCircle2,
  XCircle,
  Loader2,
  ClipboardList,
} from 'lucide-react'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, Card, Empty, Field, Kpi, PageHeader, Toggle, cx } from '../components/ui'
import { fdatetime, relTime, fdate } from '../domain/labels'
import { wait } from '../services/auth'

export function IntegrationsPage({ embedded }: { embedded?: boolean }) {
  const { s, act, syncing, connection } = useApp()
  const last = s.syncRuns[0]
  const openErrors = s.syncRuns.flatMap((r) => r.errors.filter((e) => !e.resolved && s.remote.some((x) => x.id === e.eventId)))
  const pendingReview = s.reviewDocs.filter((d) => d.status === 'pendiente').length
  const offline = connection === 'offline'
  return (
    <div className="anim-in">
      <PageHeader
        section={embedded}
        title="Integraciones y sincronización"
        subtitle="El aplicativo complementa el sistema comercial de VANTIA (Google Forms, Apps Script, Sheets y correo). Integraciones simuladas en este prototipo."
        actions={
          <>
            <Button icon={Zap} onClick={act.simulateActivity}>
              Simular actividad externa
            </Button>
            <Button variant="primary" icon={RefreshCw} loading={syncing} disabled={offline} onClick={() => act.runSync(true)}>
              Sincronizar ahora
            </Button>
          </>
        }
      />
      {offline && (
        <div className="mb-4">
          <Alert tone="warn" title="Sin conexión">
            La recepción de nuevas órdenes externas y el procesamiento documental requieren conexión.
          </Alert>
        </div>
      )}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Última sincronización" value={<span className="text-lg">{relTime(s.lastSync)}</span>} icon={Clock} hint={fdatetime(s.lastSync)} />
        <Kpi
          label="Órdenes nuevas detectadas"
          value={last?.newOrders.length ?? 0}
          icon={FilePlus2}
          tone="ok"
          hint={last?.newOrders.join(', ') || 'En la última ejecución'}
        />
        <Kpi
          label="Órdenes actualizadas"
          value={last?.updated.length ?? 0}
          icon={RotateCw}
          tone="info"
          hint={[...new Set(last?.updated ?? [])].join(', ') || 'Sin duplicados'}
        />
        <Kpi label="Documentos procesados" value={last?.documents ?? 0} icon={FileCheck2} />
        <Kpi label="Pendientes de revisión" value={pendingReview} icon={FileQuestion} tone="warn" onClick={() => go('/ordenes/revision')} />
        <Kpi label="Errores de sincronización" value={openErrors.length} icon={AlertOctagon} tone={openErrors.length ? 'bad' : 'ok'} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          {openErrors.length > 0 && (
            <Card
              title="Errores de sincronización"
              icon={AlertOctagon}
              action={
                <Button size="sm" variant="primary" icon={RotateCw} loading={syncing} disabled={offline} onClick={() => act.runSync(true)}>
                  Reintentar
                </Button>
              }
            >
              <div className="space-y-2">
                {openErrors.map((e) => (
                  <Alert key={e.id} tone="bad">
                    {e.message}
                  </Alert>
                ))}
              </div>
            </Card>
          )}
          <Card title="Cambios en espera en Google Sheets" icon={Sheet} subtitle="Simulación de la fuente externa: se aplican al sincronizar">
            {s.remote.length ? (
              <ul className="divide-y divide-line/70">
                {s.remote.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="h-2 w-2 rounded-full bg-info" />
                    <span className="flex-1">
                      {e.kind === 'nueva_orden'
                        ? `Nueva orden ${e.order.id} (${e.order.payment === 'pendiente' ? 'pago pendiente: no se crea aún' : e.order.payment === 'parcial' ? 'parcialmente pagada' : 'pagada'})`
                        : e.kind === 'pago'
                          ? `Cambio de pago en ${e.orderId} → ${e.payment}`
                          : e.kind === 'cotizacion'
                            ? `Cotización aceptada en ${e.orderId}: ${e.authorized} u.`
                            : e.kind === 'autorizacion_ambigua'
                              ? `Respuesta de cotización ambigua en ${e.orderId}`
                              : `Fila repetida de la orden ${e.orderId}`}
                    </span>
                    {'failed' in e && e.failed && <Badge tone="bad">Falló · reintentar</Badge>}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={CheckCircle2} title="Todo sincronizado" body="No hay cambios en espera. Usa «Simular actividad externa» para generar nuevos." />
            )}
          </Card>
          <Card title="Historial de sincronizaciones" icon={ClipboardList} pad={false}>
            <div className="divide-y divide-line/70">
              {s.syncRuns.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                  <span className="w-40 font-medium">{fdatetime(r.at)}</span>
                  <Badge tone={r.manual ? 'brand' : 'mute'}>{r.manual ? 'Manual' : 'Automática'}</Badge>
                  <span className="text-ink-2">
                    {r.newOrders.length} nuevas · {r.updated.length} actualizadas · {r.documents} docs · {r.review} a revisión
                  </span>
                  {r.errors.length > 0 && <Badge tone="bad">{r.errors.length} error(es)</Badge>}
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-4">
          <ConnectionCard
            id="sheets"
            icon={Sheet}
            title="Google Sheets"
            desc="Fuente principal: número de orden, estado de pago, cotizaciones y actualizaciones."
            url={s.settings.sync.sheetsUrl}
          />
          <ConnectionCard
            id="script"
            icon={Code2}
            title="Google Apps Script"
            desc="Recupera los PDF adjuntos y las respuestas de cotización."
            url={s.settings.sync.scriptUrl}
          />
          <ConnectionCard id="mail" icon={Mail} title="Fuente de documentos PDF" desc="Correo de órdenes de VANTIA." url={s.settings.sync.mailbox} />
          <Card title="Reglas de sincronización" icon={PlugZap}>
            <ul className="space-y-1.5 text-sm text-ink-2">
              <li>
                • Se crean automáticamente las órdenes <b>pagadas</b> o <b>parcialmente pagadas</b>.
              </li>
              <li>
                • El número de orden es la clave: una sincronización repetida <b>actualiza</b>, nunca duplica.
              </li>
              <li>
                • Las autorizaciones ambiguas van a <b>revisión manual</b>; no se asumen.
              </li>
              <li>
                • Fecha de inicio de sincronización: <b>{fdate(s.settings.sync.startDate)}</b>.
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

function ConnectionCard({
  id,
  icon: Icon,
  title,
  desc,
  url,
}: {
  id: 'sheets' | 'script' | 'mail'
  icon: React.ElementType
  title: string
  desc: string
  url: string
}) {
  const { s, act, connection } = useApp()
  const on = s.settings.sync.connected[id]
  const [test, setTest] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const run = async () => {
    setTest('testing')
    await wait(1200)
    setTest(on && connection !== 'offline' ? 'ok' : 'fail')
  }
  return (
    <Card
      title={title}
      icon={Icon}
      action={
        <Toggle
          checked={on}
          label={`Conectar ${title}`}
          onChange={(v) => {
            act.updateSettings({ sync: { ...s.settings.sync, connected: { ...s.settings.sync.connected, [id]: v } } })
            setTest('idle')
          }}
        />
      }
    >
      <p className="text-xs text-ink-2">{desc}</p>
      <p className="mt-2 truncate rounded-lg bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ink-3">{url}</p>
      <div className="mt-3 flex items-center justify-between">
        <Badge tone={on ? (connection === 'offline' ? 'warn' : 'ok') : 'mute'} dot>
          {on ? (connection === 'offline' ? 'Sin conexión' : 'Conectado (simulado)') : 'Desconectado'}
        </Badge>
        <Button size="sm" onClick={run} loading={test === 'testing'}>
          Probar conexión
        </Button>
      </div>
      {test === 'ok' && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ok">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Conexión simulada correcta · última sincronización {relTime(s.lastSync)}
        </p>
      )}
      {test === 'fail' && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-bad">
          <XCircle className="h-3.5 w-3.5" />
          No fue posible conectar. Verifica la conexión o actívala.
        </p>
      )}
    </Card>
  )
}
