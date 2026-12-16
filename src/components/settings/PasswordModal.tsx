import { useEffect, useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal } from '../ui'
import { validatePasswordChange } from '../../domain/catalogAdmin'

/** Cambio de contraseña (simulado en la demostración). */
export function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const [a, setA] = useState(''),
    [b, setB] = useState(''),
    [c, setC] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setA('')
      setB('')
      setC('')
      setErr('')
    }
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cambiar contraseña"
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="primary"
            onClick={() => {
              const error = validatePasswordChange(a, b, c)
              if (error) return setErr(error)
              toast({ tone: 'ok', title: 'Contraseña actualizada (simulado)', body: 'En la demo se sigue usando la contraseña inicial.' })
              onClose()
            }}
          >
            Actualizar
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <Alert tone="bad">{err}</Alert>}
        <Field label="Contraseña actual">
          <input type="password" className="input" value={a} onChange={(e) => setA(e.target.value)} />
        </Field>
        <Field label="Nueva contraseña" hint="Mínimo 8 caracteres e incluir un número.">
          <input type="password" className="input" value={b} onChange={(e) => setB(e.target.value)} />
        </Field>
        <Field label="Confirmar nueva contraseña">
          <input type="password" className="input" value={c} onChange={(e) => setC(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
