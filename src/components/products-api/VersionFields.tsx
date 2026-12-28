// ===== Una versión del producto (doctor, técnico o público): interruptor, textos y precio =====
import { Field, Toggle, cx } from '../ui'
import type { AUDIENCES, DraftErrors, VersionDraft } from '../../domain/productsApi'

export function VersionFields({
  audience,
  value,
  exists,
  errors,
  onChange,
}: {
  audience: (typeof AUDIENCES)[number]
  value: VersionDraft
  /** Ya está guardada: apagada se conserva y se puede seguir editando. */
  exists: boolean
  errors: DraftErrors
  onChange: (patch: Partial<VersionDraft>) => void
}) {
  const { key, label, hint, priced } = audience
  return (
    <section aria-label={label} className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">{label}</h3>
          <p className="text-xs text-ink-3">{value.active ? hint : exists ? 'Apagado: no se ofrece, pero se conserva.' : 'No se ofrece.'}</p>
        </div>
        <Toggle checked={value.active} onChange={(active) => onChange({ active })} label={`Ofrecer al ${label.toLowerCase()}`} />
      </div>
      {(value.active || exists) && (
        <div className={cx('mt-4 space-y-3', !value.active && 'opacity-60')}>
          <Field label="Nombre" required error={errors[`${key}.name`]}>
            <input className="input" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
          </Field>
          {priced && (
            <div>
              <Field label="Precio" required={!value.quoteOnly} error={errors[`${key}.price`]}>
                <input
                  className="input tabular-nums"
                  inputMode="numeric"
                  placeholder={value.quoteOnly ? 'A cotizar' : '255.000'}
                  disabled={value.quoteOnly}
                  value={value.quoteOnly ? '' : value.price}
                  onChange={(e) => onChange({ price: e.target.value })}
                />
              </Field>
              <label className="mt-2 flex items-center gap-2 text-sm touch:min-h-10">
                <input type="checkbox" checked={value.quoteOnly} onChange={(e) => onChange({ quoteOnly: e.target.checked })} />A cotizar (sin precio fijo)
              </label>
            </div>
          )}
          <Field label="Frase de la tarjeta" error={errors[`${key}.summary`]}>
            <textarea className="input h-auto py-2" rows={2} value={value.summary} onChange={(e) => onChange({ summary: e.target.value })} />
          </Field>
          <Field label="Descripción" error={errors[`${key}.description`]}>
            <textarea className="input h-auto py-2" rows={4} value={value.description} onChange={(e) => onChange({ description: e.target.value })} />
          </Field>
          <Field label="Detalles" hint="Uno por línea." error={errors[`${key}.facts`]}>
            <textarea className="input h-auto py-2" rows={3} value={value.facts} onChange={(e) => onChange({ facts: e.target.value })} />
          </Field>
          <Field label="Nota" error={errors[`${key}.note`]}>
            <textarea className="input h-auto py-2" rows={2} value={value.note} onChange={(e) => onChange({ note: e.target.value })} />
          </Field>
        </div>
      )}
    </section>
  )
}
