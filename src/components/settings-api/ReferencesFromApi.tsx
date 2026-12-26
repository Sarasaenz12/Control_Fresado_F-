// ===== Configuración › Referencias de disco, desde el servidor =====
// Una referencia combina material, marca, tipo y color (de los catálogos) con diámetro y altura; el servidor arma su
// nombre (`98×18 A2`). Creada, su identidad no cambia: solo se editan el stock mínimo propio y el código.
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Button, Card } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { useAllReferencesQuery, useUpdateReference } from '../../services/queries/catalogs'
import type { ReferenceOption } from '../../services/queries/inventory'
import { OptionRow } from './OptionRow'
import { ReferenceModal } from './ReferenceModal'

const detail = (r: ReferenceOption) =>
  [r.material, r.brand, r.discType, r.code && 'código ' + r.code, r.minStock === null ? 'sin mínimo propio' : 'mínimo ' + r.minStock]
    .filter(Boolean)
    .join(' · ')

export function ReferencesFromApi() {
  const { toast } = useApp()
  const query = useAllReferencesQuery()
  const update = useUpdateReference()
  // `null` = cerrado; `'new'` = nueva; una referencia = editar esa.
  const [edit, setEdit] = useState<ReferenceOption | 'new' | null>(null)
  const toggle = (r: ReferenceOption, active: boolean) =>
    update.mutate(
      { id: r.id, active },
      {
        onSuccess: () => toast({ tone: 'ok', title: active ? 'Referencia activada' : 'Referencia desactivada' }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo cambiar', body: errorMessage(e) }),
      },
    )
  return (
    <Card
      title="Referencias de discos"
      subtitle="Material, marca, tipo, diámetro, altura y color. El nombre lo genera el sistema."
      action={
        <Button size="sm" variant="primary" icon={Plus} onClick={() => setEdit('new')}>
          Agregar
        </Button>
      }
      pad={false}
    >
      <QueryState query={query} loadingLabel="Cargando referencias…" emptyTitle="Sin referencias" emptyBody="Agrega la primera con «Agregar».">
        {(refs) => (
          <div className="divide-y divide-line/70">
            {refs.map((r) => (
              <OptionRow key={r.id} title={r.name} detail={detail(r)} active={r.active} onToggle={(v) => toggle(r, v)} onEdit={() => setEdit(r)} />
            ))}
          </div>
        )}
      </QueryState>
      {edit && <ReferenceModal reference={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </Card>
  )
}
