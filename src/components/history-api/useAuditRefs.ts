// ===== Nombres de lo que menciona una entrada de la bitácora =====
// La bitácora guarda códigos internos: aquí se busca el número de la orden, sus trabajos, el disco y el proveedor. Solo
// se pide lo que la entrada menciona, y varias entradas de la misma orden comparten la consulta.
import { auditTargets, type AuditRefs } from '../../domain/historyApi'
import { discSpecs, discTag } from '../../domain/verificationApi'
import { useDiscsQuery } from '../../services/queries/discs'
import { useAllReferencesQuery } from '../../services/queries/catalogs'
import { useSuppliersQuery } from '../../services/queries/inventory'
import { useOrderQuery } from '../../services/queries/orders'
import type { AuditEntryApi } from '../../services/queries/audit'

export function useAuditRefs(e: AuditEntryApi): AuditRefs {
  const need = auditTargets(e)
  const order = useOrderQuery(need.orderId ?? '', need.orderId !== null)
  const discs = useDiscsQuery({}, need.disc)
  const suppliers = useSuppliersQuery(need.supplier)
  const references = useAllReferencesQuery(need.reference)
  const ref = references.data?.find((r) => r.id === e.entityId)
  // `isLoading` es falso en una consulta que no se pidió.
  const loading = [order, discs, suppliers, references].some((q) => q.isLoading)
  return {
    order: order.data && { number: order.data.number, works: Object.fromEntries(order.data.procedures.map((p) => [p.id, p.workType])) },
    discs: discs.data && Object.fromEntries(discs.data.map((d) => [d.id, discTag(d)])),
    suppliers: suppliers.data && Object.fromEntries(suppliers.data.map((s) => [s.id, s.name])),
    reference: ref && discSpecs({ reference: ref.name }, ref),
    missing: loading ? '…' : 'No disponible',
  }
}
