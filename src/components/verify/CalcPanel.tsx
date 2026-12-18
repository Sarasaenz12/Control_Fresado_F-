import type { OrderLine } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, cx } from '../ui'
import { nm } from '../domain'
import { diffLabel } from '../../domain/rules'
import { verificationResult, type assessVerification, type VerifyMode } from '../../domain/verification'

const RESULT_TONE = { info: 'bg-info-bg text-info', ok: 'bg-ok-bg text-ok', bad: 'bg-bad-bg text-bad' }

/** Panel de cálculo automático: cantidades, diferencia, resultado y avisos. */
export function CalcPanel({ line, mode, step, a }: { line: OrderLine; mode: VerifyMode; step: number; a: ReturnType<typeof assessVerification> }) {
  const { s } = useApp()
  const { prev, thisQty, totalValid, diff, areas, matMismatch, warnings, errors } = a
  const result = verificationResult(mode, diff)
  return (
    <div className="card p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-3">Cálculo automático</p>
      <dl className="space-y-1.5 text-sm">
        {[
          ['Solicitadas', line.requested],
          ['Autorizadas', line.authorized],
          ['Registradas antes', prev],
          ['Esta verificación', thisQty],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-ink-2">{k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-1.5">
          <dt className="font-semibold">Fresadas (válidas)</dt>
          <dd className="font-bold tabular-nums">{totalValid}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="font-semibold">Diferencia</dt>
          <dd className={cx('font-bold tabular-nums', diff === 0 ? 'text-ok' : 'text-bad')}>{diffLabel(0, diff)}</dd>
        </div>
      </dl>
      <div className={cx('mt-3 rounded-xl px-3 py-2.5 text-sm font-semibold', RESULT_TONE[result.tone])}>{result.text}</div>
      <div className="mt-3 space-y-2">
        {mode !== 'ninguno' && thisQty > 0 && diff !== 0 && <Alert tone="warn">Las cantidades no coinciden con las autorizadas.</Alert>}
        {areas.size > 1 && (
          <Alert tone="warn" title="Discos de áreas diferentes">
            Se combinan discos de {[...areas].map((a) => nm(s.catalogs.areas, a)).join(' y ')}. Confirma que es correcto (regla pendiente de definición).
          </Alert>
        )}
        {matMismatch.length > 0 && (
          <Alert tone="info">
            El material de {matMismatch.map((d) => d.number ?? d.id).join(', ')} difiere del solicitado ({nm(s.catalogs.materials, line.material)}).
          </Alert>
        )}
        {mode !== 'ninguno' &&
          warnings.map((w) => (
            <Alert key={w} tone="warn">
              {w}
            </Alert>
          ))}
        {step === 2 && errors.length > 0 && thisQty > 0 && <Alert tone="bad">{errors[0]}</Alert>}
      </div>
    </div>
  )
}
