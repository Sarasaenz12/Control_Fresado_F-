import { Disc3 } from 'lucide-react'
import { useApp } from '../../store/store'
import { nm } from '../domain'
import { fdate } from '../../domain/labels'
import { discLabelById, referenceFull } from '../../domain/inventory'
import type { VerifyEntry } from '../../domain/verification'

/** Paso 3: discos y unidades que se registrarán, con la fecha de fresado. */
export function VerifySummary({ used, milledAt, notes }: { used: VerifyEntry[]; milledAt?: string; notes: string }) {
  const { s } = useApp()
  return (
    <div className="card space-y-3 p-4 sm:p-5">
      <p className="font-semibold">Resumen de la verificación</p>
      <div className="divide-y divide-line rounded-xl border border-line">
        {used.map((e) => {
          const d = s.discs.find((x) => x.id === e.disc)!
          return (
            <div key={e.key} className="flex items-center gap-3 px-3 py-2.5">
              <Disc3 className="h-4 w-4 text-brand" />
              <span className="font-semibold">{discLabelById(s, e.disc)}</span>
              <span className="flex-1 truncate text-xs text-ink-3">
                {d.reference ? referenceFull(s, d.reference) + ' · ' : ''}
                {nm(s.catalogs.materials, d.material)} · {nm(s.catalogs.brands, d.brand)} · {nm(s.catalogs.colors, d.color)} ·{' '}
                {nm(s.catalogs.thicknesses, d.thickness)} · {nm(s.catalogs.areas, d.area)}
              </span>
              <span className="font-semibold">{e.qty} u.</span>
            </div>
          )
        })}
      </div>
      <p className="text-sm text-ink-2">
        Fecha de fresado: <b>{milledAt ? fdate(milledAt) : 'no registrada'}</b> · Fecha de registro: <b>automática (ahora)</b>
        {notes && <> · Obs.: {notes}</>}
      </p>
    </div>
  )
}
