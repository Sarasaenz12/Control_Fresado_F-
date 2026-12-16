import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { Dimension, Filters } from '../../models/types'
import { useApp } from '../../store/store'
import { Select } from '../ui'
import { ChartCard, SimpleChart } from '../charts'
import { aggregate } from '../../domain/analytics'
import { DataCard } from './DataCard'

/** Reprocesos agrupados por motivo, procedimiento, material, disco o periodo. */
export function ReprocessesReport({ f }: { f: Filters }) {
  const { s } = useApp()
  const [dim, setDim] = useState<Dimension>('motivo')
  const data = aggregate(s, 'reprocesses', dim, f)
  return (
    <>
      <ChartCard
        title="Reprocesos"
        icon={RotateCcw}
        action={
          <Select
            value={dim}
            onChange={(v) => setDim(v as Dimension)}
            options={[
              { value: 'motivo', label: 'Por motivo' },
              { value: 'procedimiento', label: 'Por procedimiento' },
              { value: 'material', label: 'Por material' },
              { value: 'disco', label: 'Por disco' },
              { value: 'fecha', label: 'Por periodo' },
            ]}
            className="h-8 w-40 text-xs"
          />
        }
      >
        <SimpleChart data={data} type={dim === 'fecha' ? 'line' : 'hbar'} valueName="Reprocesos" color="#AA7838" />
      </ChartCard>
      <DataCard headers={['Grupo', 'Reprocesos']} rows={data.map((d) => [d.label, d.value])} />
    </>
  )
}
