import React from 'react'
import { GitCompareArrows, Smartphone, Cloud, CheckCircle2 } from 'lucide-react'
import { useApp } from '../store/store'
import { Badge, Button, Card, Empty, PageHeader } from '../components/ui'
import { fdatetime } from '../domain/labels'

export function ConflictsPage() {
  const { s, act, toast } = useApp()
  const open = s.conflicts.filter((c) => c.status === 'abierto')
  const done = s.conflicts.filter((c) => c.status === 'resuelto')
  return (
    <div className="anim-in">
      <PageHeader title="Revisión de conflictos" subtitle="Diferencias entre la información guardada en el dispositivo sin conexión y la información remota." />
      {open.length ? (
        <div className="space-y-4">
          {open.map((c) => (
            <Card
              key={c.id}
              title={
                <>
                  Orden{' '}
                  <a href={'#/ordenes/' + c.orderId} className="text-accent-600 hover:underline">
                    {c.orderId}
                  </a>
                </>
              }
              icon={GitCompareArrows}
              subtitle={`${c.field} · detectado ${fdatetime(c.createdAt)}`}
            >
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl border-2 border-line p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase text-ink-3">
                    <Smartphone className="h-4 w-4" />
                    Versión local
                  </p>
                  <p className="mt-2 text-sm">{c.local}</p>
                  <Button
                    className="mt-3 w-full"
                    onClick={() => {
                      act.resolveConflict(c.id, 'local')
                      toast({ tone: 'ok', title: 'Se conservó la versión local' })
                    }}
                  >
                    Conservar local
                  </Button>
                </div>
                <div className="rounded-2xl border-2 border-line p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase text-ink-3">
                    <Cloud className="h-4 w-4" />
                    Versión remota (Google Sheets)
                  </p>
                  <p className="mt-2 text-sm">{c.remote}</p>
                  <Button
                    variant="primary"
                    className="mt-3 w-full"
                    onClick={() => {
                      act.resolveConflict(c.id, 'remoto')
                      toast({ tone: 'ok', title: 'Se aplicó la versión remota', body: 'Los estados y discrepancias se recalcularon.' })
                    }}
                  >
                    Usar remota
                  </Button>
                </div>
              </div>
              <p className="mt-3 text-xs text-ink-3">
                Los registros de verificación ya se sincronizaron sin duplicados; solo esta diferencia requiere tu decisión.
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon={CheckCircle2}
            title="No hay conflictos pendientes"
            body="Simula una pérdida de conexión desde el indicador de estado, registra una verificación y reconéctate para ver este flujo."
          />
        </div>
      )}
      {done.length > 0 && (
        <Card title="Resueltos" className="mt-4" pad={false}>
          <div className="divide-y divide-line/70">
            {done.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <b>{c.orderId}</b>
                <span className="flex-1 text-ink-2">{c.field}</span>
                <Badge tone="ok">{c.choice === 'local' ? 'Local conservada' : 'Remota aplicada'}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
