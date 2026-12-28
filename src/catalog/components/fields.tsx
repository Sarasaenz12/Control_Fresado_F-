// Campos y botones de los formularios de la cuenta.
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string
  value: string
  onChange: (value: string) => void
  help?: string
  error?: string
  optional?: boolean
}

export function TextField({ label, value, onChange, help, error, optional = false, children, ...input }: TextFieldProps & { children?: ReactNode }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <small> (opcional)</small>}
      </label>
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
      <div className="control">
        <input
          {...input}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        />
        {children}
      </div>
      {error && (
        <p className="err" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

export function PasswordField(props: Omit<TextFieldProps, 'type'>) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField {...props} type={visible ? 'text' : 'password'}>
      <button type="button" className="peek" aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? 'Ocultar' : 'Ver'}
      </button>
    </TextField>
  )
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="btn" disabled={busy}>
      {busy ? 'Un momento…' : children}
    </button>
  )
}

/** Lo que respondió el servidor. */
export function Notice({ tone, children }: { tone: 'bad' | 'ok' | 'info'; children: ReactNode }) {
  return (
    <div className={`notice ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}
