import { useApp } from '../../store/store'
import { errorMessage } from '../QueryState'
import { Select } from '../ui'
import { useAssignTechnician, useTechniciansQuery } from '../../services/queries/production'

/** Quién hace la orden completa; elegir a otro se la pasa al instante. `technicianId` de uno desactivado = sin asignar. */
export function TechnicianSelect({ orderId, orderNumber, technicianId }: { orderId: string; orderNumber: string; technicianId: string | null }) {
  const { toast } = useApp()
  const technicians = useTechniciansQuery().data ?? []
  const assign = useAssignTechnician()
  const onChange = (id: string) =>
    assign.mutate(
      { orderId, technicianId: id },
      {
        onSuccess: () => toast({ tone: 'ok', title: `Orden ${orderNumber}: ahora es de ${technicians.find((t) => t.id === id)?.name}` }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo asignar', body: errorMessage(e) }),
      },
    )
  return (
    <Select
      aria-label={`Técnico de la orden ${orderNumber}`}
      value={technicians.some((t) => t.id === technicianId) ? technicianId! : ''}
      disabled={assign.isPending}
      onChange={(id) => id && onChange(id)}
      placeholder="Sin asignar"
      options={technicians.map((t) => ({ value: t.id, label: t.name }))}
    />
  )
}
