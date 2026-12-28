// ===== Lo que necesita quien fresa: observaciones y archivos, sin nada del paciente =====
import { Button, Modal } from '../ui'
import { QueryState } from '../QueryState'
import { useBriefQuery } from '../../services/queries/requests'
import { FileList } from './FileList'

export function OrderBriefModal({ orderId, orderNumber, onClose }: { orderId: string; orderNumber: string; onClose: () => void }) {
  const query = useBriefQuery(orderId)
  return (
    <Modal open onClose={onClose} title={`Orden ${orderNumber}`} subtitle="Observaciones y archivos" footer={<Button onClick={onClose}>Cerrar</Button>}>
      <QueryState query={query} loadingLabel="Cargando…">
        {(b) => (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-semibold">Observaciones</p>
              <p className="whitespace-pre-line">{b.observations ?? 'Ninguna'}</p>
            </div>
            <div>
              <p className="font-semibold">Archivos</p>
              {b.files.length ? <FileList orderId={orderId} files={b.files} /> : <p>Ninguno</p>}
            </div>
          </div>
        )}
      </QueryState>
    </Modal>
  )
}
