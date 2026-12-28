// ===== Ficha de un cliente: sus datos y todas sus órdenes, con filtros =====
import { useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Badge, Button, Card, Empty, Modal, PageHeader } from '../ui'
import { QueryState } from '../QueryState'
import { CLIENT_TYPE_LABEL, type ClientApi } from '../../domain/clientsApi'
import { useClientsQuery } from '../../services/queries/clients'
import { OrdersFromApi } from '../orders-api/OrdersFromApi'
import { ClientForm } from './ClientForm'

export function ClientDetailFromApi({ id }: { id: string }) {
  const query = useClientsQuery()
  return (
    <div className="anim-in">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => go('/clientes')} className="mb-2">
        Clientes
      </Button>
      <QueryState query={query} isEmpty={() => false} loadingLabel="Cargando el cliente…">
        {(all) => {
          const client = all.find((c) => c.id === id)
          return client ? <ClientFile client={client} /> : <Empty title="El cliente no existe" body="Búscalo en la lista de clientes." />
        }}
      </QueryState>
    </div>
  )
}

function ClientFile({ client: c }: { client: ClientApi }) {
  const { toast } = useApp()
  const [editing, setEditing] = useState(false)
  const close = () => setEditing(false)
  const facts: [string, string | null][] = [
    ['Código', c.code],
    ['Dirección', c.address],
    ['Celular', c.phone],
    ['Correo', c.email],
    ...(c.rethus ? ([['ReTHUS', c.rethus]] as [string, string][]) : []),
  ]
  return (
    <div className="space-y-4">
      <PageHeader
        title={c.name}
        subtitle={CLIENT_TYPE_LABEL[c.type]}
        actions={
          <Button icon={Pencil} onClick={() => setEditing(true)}>
            Editar datos
          </Button>
        }
      />
      {!c.active && <Badge tone="mute">Apagado: no sale al crear órdenes</Badge>}
      <Card>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-ink-3">{label}</dt>
              <dd className="break-words font-medium">{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <section aria-label="Órdenes del cliente">
        <h2 className="mb-2 text-lg font-semibold">Órdenes</h2>
        <OrdersFromApi clientId={c.id} />
      </section>
      {editing && (
        <Modal open onClose={close} title={c.name}>
          <ClientForm
            client={c}
            submitLabel="Guardar cliente"
            onCancel={close}
            onSaved={() => {
              toast({ tone: 'ok', title: 'Cliente guardado' })
              close()
            }}
          />
        </Modal>
      )}
    </div>
  )
}
