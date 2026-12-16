import { useState } from 'react'
import { User, Monitor, ShieldCheck, HardDrive, Database, RotateCcw, Check, Palette, CloudUpload } from 'lucide-react'
import { useApp } from '../../store/store'
import { Badge, Button, Card, ConfirmDialog, Field, Segmented, Toggle } from '../ui'
import { fdatetime } from '../../domain/labels'
import { storageEstimate } from '../../services/storage'
import { wait } from '../../services/wait'
import { pendingSyncCount } from '../../domain/shell'
import { PasswordModal } from './PasswordModal'

/** Preferencias generales: perfil, visualización, seguridad y copias de seguridad (demostración). */
export function GeneralSettings() {
  const { s, act, toast, connection } = useApp()
  const st = s.settings
  const [profile, setProfile] = useState(st.profile)
  const [pwd, setPwd] = useState(false)
  const [reset, setReset] = useState(false)
  const [backing, setBacking] = useState(false)
  const size = storageEstimate(s)
  const pending = pendingSyncCount(s)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Perfil" icon={User}>
        <div className="space-y-3">
          <Field label="Nombre">
            <input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          </Field>
          <Field label="Correo" hint="Única usuaria autorizada. No hay registro público ni gestión de roles.">
            <input className="input" value={profile.email} disabled />
          </Field>
          <Field label="Cargo">
            <input className="input" value={profile.role} onChange={(e) => setProfile({ ...profile, role: e.target.value })} />
          </Field>
          <div className="flex justify-end">
            <Button
              variant="primary"
              icon={Check}
              onClick={() => {
                act.updateSettings({ profile })
                toast({ tone: 'ok', title: 'Perfil actualizado' })
              }}
            >
              Guardar perfil
            </Button>
          </div>
        </div>
      </Card>
      <Card title="Preferencias de visualización" icon={Monitor}>
        <div className="space-y-4">
          <Field label="Formato de fecha">
            <Segmented
              value={st.dateFormat}
              onChange={(v) => act.updateSettings({ dateFormat: v })}
              options={[
                { value: 'dd/mm/aaaa', label: '31/12/2026' },
                { value: 'dd mmm aaaa', label: '31 dic 2026' },
                { value: 'aaaa-mm-dd', label: '2026-12-31' },
              ]}
            />
          </Field>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Menú lateral colapsado</p>
              <p className="text-xs text-ink-3">Solo en computador y tablet.</p>
            </div>
            <Toggle checked={st.sidebarCollapsed} onChange={(v) => act.updateSettings({ sidebarCollapsed: v })} />
          </div>
          <div className="rounded-xl bg-canvas p-3 text-xs text-ink-2">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <Palette className="h-3.5 w-3.5" />
              Identidad visual configurable
            </p>
            Los colores, el logotipo y la tipografía se definen en un único lugar (variables de tema) para incorporar la identidad oficial de VANTIA.
          </div>
        </div>
      </Card>
      <Card title="Seguridad" icon={ShieldCheck}>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Sesión activa</span>
            <Badge tone="ok">Este dispositivo</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Datos de pacientes</span>
            <Badge tone="brand">Solo nombres ficticios en la demo</Badge>
          </div>
          <Button icon={ShieldCheck} onClick={() => setPwd(true)}>
            Cambiar contraseña
          </Button>
        </div>
      </Card>
      <Card title="Copias de seguridad y almacenamiento" icon={HardDrive}>
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Última copia de seguridad</span>
            <span className="font-semibold">{fdatetime(st.lastBackup)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Almacenamiento local (IndexedDB)</span>
            <span className="font-semibold">{(size / 1024).toFixed(0)} KB</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Estado de sincronización local</span>
            {pending ? (
              <Badge tone="warn">
                <CloudUpload className="h-3 w-3" />
                {pending} pendientes
              </Badge>
            ) : (
              <Badge tone="ok">{connection === 'offline' ? 'Sin conexión · al día' : 'Sincronizado'}</Badge>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-2">Disponible sin conexión</span>
            <span className="font-semibold">
              {s.orders.length} órdenes · {s.discs.length} discos
            </span>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              icon={Database}
              loading={backing}
              onClick={async () => {
                setBacking(true)
                await wait(1200)
                act.updateSettings({ lastBackup: new Date().toISOString().slice(0, 19) })
                setBacking(false)
                toast({ tone: 'ok', title: 'Copia de seguridad simulada completada' })
              }}
            >
              Crear copia ahora
            </Button>
            <Button variant="ghost" icon={RotateCcw} onClick={() => setReset(true)}>
              Restablecer datos de demostración
            </Button>
          </div>
        </div>
      </Card>
      <PasswordModal open={pwd} onClose={() => setPwd(false)} />
      <ConfirmDialog
        open={reset}
        onClose={() => setReset(false)}
        danger
        title="Restablecer datos de demostración"
        confirmLabel="Restablecer"
        body="Se eliminarán todas las acciones realizadas en este prototipo y se cargarán de nuevo los datos ficticios iniciales. Esta acción solo existe en la demo."
        onConfirm={() => act.resetDemo()}
      />
    </div>
  )
}
