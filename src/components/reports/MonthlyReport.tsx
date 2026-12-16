import { useMemo, useState } from 'react'
import { addSheet, newWorkbook, saveWorkbook } from '../../services/spreadsheet'
import { CalendarDays, FileSpreadsheet, Info } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Select } from '../ui'

import { fdate, today } from '../../domain/labels'
import { monthlyProduction } from '../../domain/inventoryReports'

// ---------- Informe mensual de producción ----------
const UNIT_LABEL = {
  physical: 'Unidades fresadas físicamente (incluye reprocesos)',
  valid: 'Unidades válidas (sin reprocesos)',
  records: 'Cantidad de registros de fresado',
} as const
export function MonthlyReport() {
  const { s, act, toast } = useApp()
  const months = useMemo(
    () => [...new Set([today().slice(0, 7), ...s.records.map((r) => (r.milledAt ?? r.registeredAt).slice(0, 7))])].sort((a, b) => b.localeCompare(a)),
    [s],
  )
  const [m, setM] = useState(months[0])
  const unit = s.settings.monthlyReport.millingUnit
  const [pick, setPick] = useState<'physical' | 'valid' | 'records'>('physical')
  const [y, mo] = m.split('-').map(Number)
  const { rows, sinFecha, total: totalF } = monthlyProduction(s, m, unit)
  const monthName = new Date(y, mo - 1, 15).toLocaleDateString('es', { month: 'long', year: 'numeric' })
  const exportXls = () => {
    const wb = newWorkbook()
    const data = rows.map((r) => ({
      Fecha: fdate(r.day),
      Fresado: unit ? r.fresado : 'Pendiente de confirmar unidad',
      Diseño: 'Pendiente de definición',
      Clínica: 'Pendiente de definición',
    }))
    data.push({
      Fecha: 'Total',
      Fresado: unit ? totalF : 'Pendiente de confirmar unidad',
      Diseño: 'Pendiente de definición',
      Clínica: 'Pendiente de definición',
    } as any)
    addSheet(wb, 'Informe mensual', data)
    addSheet(wb, 'Notas', [
      { Nota: unit ? `Fresado = ${UNIT_LABEL[unit]} según la fecha real de fresado.` : 'La unidad de conteo de Fresado no se ha confirmado.' },
      { Nota: 'Diseño y Clínica: cálculo pendiente de definición con el laboratorio. No se muestran valores ficticios.' },
      { Nota: `${sinFecha} registros del mes sin fecha de fresado no se incluyen.` },
    ])
    void saveWorkbook(wb, `informe_mensual_${m}.xlsx`)
    toast({ tone: 'ok', title: 'Informe mensual exportado' })
  }
  return (
    <>
      <Card
        title="Informe mensual de producción"
        icon={CalendarDays}
        subtitle="Una fila por cada día del mes"
        action={
          <div className="flex gap-2">
            <Select
              value={m}
              onChange={setM}
              options={months.map((x) => ({
                value: x,
                label: new Date(+x.slice(0, 4), +x.slice(5, 7) - 1, 15).toLocaleDateString('es', { month: 'long', year: 'numeric' }),
              }))}
              className="w-44"
            />
            <Button size="sm" icon={FileSpreadsheet} onClick={exportXls}>
              Excel
            </Button>
          </div>
        }
      >
        {!unit ? (
          <Alert tone="warn" title="Confirma la unidad de conteo de «Fresado»">
            <p className="mb-2">Antes de calcular la columna Fresado hay que confirmar qué se cuenta. Mientras tanto, la columna se muestra como pendiente.</p>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={pick}
                onChange={(v) => setPick(v as typeof pick)}
                options={Object.entries(UNIT_LABEL).map(([value, label]) => ({ value, label }))}
                className="sm:w-96"
              />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  act.updateSettings({ monthlyReport: { millingUnit: pick } })
                  toast({ tone: 'ok', title: 'Unidad de conteo confirmada', body: UNIT_LABEL[pick] })
                }}
              >
                Confirmar unidad
              </Button>
            </div>
          </Alert>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Info className="h-4 w-4 text-brand" />
            Fresado = <b>{UNIT_LABEL[unit]}</b>, por fecha real de fresado.
            <button className="text-xs font-semibold text-accent-600 hover:underline" onClick={() => act.updateSettings({ monthlyReport: {} })}>
              Cambiar
            </button>
          </div>
        )}
        <p className="mt-2 text-xs text-ink-3">
          Diseño y Clínica: <b>pendiente de definición</b>. Se mostrarán cuando se acuerde cómo calcularlas; no se generan valores ficticios.
          {sinFecha ? ` · ${sinFecha} registros de ${monthName} sin fecha de fresado no se incluyen.` : ''}
        </p>
      </Card>
      <div className="card overflow-hidden">
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-line text-left text-xs text-ink-3">
                <th className="px-4 py-2">Fecha</th>
                <th className="px-4 text-right">Fresado</th>
                <th className="px-4 text-right">Diseño</th>
                <th className="px-4 text-right">Clínica</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const wd = new Date(r.day + 'T12:00:00').getDay()
                return (
                  <tr key={r.day} className={wd === 0 ? 'bg-canvas/70 text-ink-3' : 'border-t border-line'}>
                    <td className="px-4 py-1.5">
                      {fdate(r.day)} <span className="text-xs text-ink-3">{new Date(r.day + 'T12:00:00').toLocaleDateString('es', { weekday: 'short' })}</span>
                    </td>
                    <td className="px-4 text-right tabular-nums">{unit ? <b>{r.fresado || '—'}</b> : <span className="text-xs text-ink-3">Pendiente</span>}</td>
                    <td className="px-4 text-right text-xs text-ink-3">Pendiente de definición</td>
                    <td className="px-4 text-right text-xs text-ink-3">Pendiente de definición</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="sticky bottom-0 bg-surface">
              <tr className="border-t-2 border-line font-semibold">
                <td className="px-4 py-2">Total {monthName}</td>
                <td className="px-4 text-right">{unit ? totalF : '—'}</td>
                <td className="px-4 text-right text-xs text-ink-3">—</td>
                <td className="px-4 text-right text-xs text-ink-3">—</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  )
}
