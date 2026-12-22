// ===== Clientes: quién pide a VANTIA =====
import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Badge, Button, Card, DataTable, Empty, Modal, PageHeader, SearchInput } from '../ui'
import { QueryState } from '../QueryState'
import { CLIENT_TYPE_LABEL, clientSummary, filterClients, type ClientApi } from '../../domain/clientsApi'
import { useClientsQuery } from '../../services/queries/clients'
import { ClientForm } from './ClientForm'

const OffBadge = ({ client }: { client: ClientApi }) => (client.active ? null : <Badge tone="mute">Apagado</Badge>)

export function ClientsFromApi() {
  const { toast } = useApp()
  const query = useClientsQuery()
  const [q, setQ] = useState('')
  /** Ficha abierta; `new` = agregar. */
  const [editing, setEditing] = useState<ClientApi | 'new' | null>(null)
  const rows = useMemo(() => filterClients(query.data ?? [], q), [query.data, q])
  const close = () => setEditing(null)
  return (
    <div className="anim-in space-y-4">
      <PageHeader
        title="Clientes"
        subtitle="Doctores y técnicos que piden a VANTIA, con o sin cuenta en el portal."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
            Nuevo cliente
          </Button>
        }
      />
      <Card pad={false}>
        <div className="border-b border-line p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nombre, clínica, celular o correo" />
        </div>
        <QueryState
          query={query}
          loadingLabel="Cargando clientes…"
          emptyTitle="Aún no hay clientes"
          emptyBody="Agrega el primero aquí, o al crear una orden a mano."
        >
          {() => (
            <DataTable
              rows={rows}
              rowKey={(c) => c.id}
              onRow={setEditing}
              empty={<Empty title="Ningún cliente coincide" body="Cambia la búsqueda." />}
              columns={[
                {
                  key: 'name',
                  label: 'Cliente',
                  className: 'whitespace-normal',
                  render: (c) => (
                    <span className="inline-flex items-center gap-2 font-semibold">
                      {c.name} <OffBadge client={c} />
                    </span>
                  ),
                },
                { key: 'type', label: 'Tipo', render: (c) => CLIENT_TYPE_LABEL[c.type] },
                { key: 'clinic', label: 'Clínica', className: 'whitespace-normal', render: (c) => c.clinic ?? '—' },
                { key: 'phone', label: 'Celular', render: (c) => c.phone ?? '—' },
                { key: 'email', label: 'Correo', render: (c) => c.email ?? '—' },
              ]}
              mobileCard={(c) => (
                <div>
                  <p className="flex items-center gap-2 font-semibold">
                    {c.name} <OffBadge client={c} />
                  </p>
                  <p className="text-xs text-ink-3">{clientSummary(c)}</p>
                </div>
              )}
            />
          )}
        </QueryState>
      </Card>
      {editing && (
        <Modal open onClose={close} title={editing === 'new' ? 'Nuevo cliente' : editing.name}>
          <ClientForm
            client={editing === 'new' ? null : editing}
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
