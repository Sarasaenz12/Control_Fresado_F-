// ===== Integración y sincronización (simulada) =====
import { AlertOctagon, Clock, Code2, FileCheck2, FilePlus2, FileQuestion, Mail, PlugZap, RefreshCw, RotateCw, Sheet, Zap } from 'lucide-react'
import { go, useApp } from '../store/store'
import { Alert, Button, Card, Kpi, PageHeader } from '../components/ui'
import { ConnectionCard, RemoteEventsCard, SyncHistoryCard } from '../components/integrations'
import { fdatetime, relTime, fdate } from '../domain/labels'
import { openSyncErrors } from '../domain/syncView'

export function IntegrationsPage({ embedded }: { embedded?: boolean }) {
  const { s, act, syncing, connection } = useApp()
  const last = s.syncRuns[0]
  const openErrors = openSyncErrors(s)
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
          <RemoteEventsCard remote={s.remote} />
          <SyncHistoryCard runs={s.syncRuns} />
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
