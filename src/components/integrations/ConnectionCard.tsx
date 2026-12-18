import type React from 'react'
import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useApp } from '../../store/store'
import { Badge, Button, Card, Toggle } from '../ui'
import { relTime } from '../../domain/labels'
import { connectionState } from '../../domain/syncView'
import { wait } from '../../services/wait'

/** Conexión simulada (Sheets, Apps Script o correo): activarla y probarla. */
export function ConnectionCard({
  id,
  icon: Icon,
  title,
  desc,
  url,
}: {
  id: 'sheets' | 'script' | 'mail'
  icon: React.ElementType
  title: string
  desc: string
  url: string
}) {
  const { s, act, connection } = useApp()
  const on = s.settings.sync.connected[id]
  const state = connectionState(on, connection === 'offline')
  const [test, setTest] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const run = async () => {
    setTest('testing')
    await wait(1200)
    setTest(on && connection !== 'offline' ? 'ok' : 'fail')
  }
  return (
    <Card
      title={title}
      icon={Icon}
      action={
        <Toggle
          checked={on}
          label={`Conectar ${title}`}
          onChange={(v) => {
            act.updateSettings({ sync: { ...s.settings.sync, connected: { ...s.settings.sync.connected, [id]: v } } })
            setTest('idle')
          }}
        />
      }
    >
      <p className="text-xs text-ink-2">{desc}</p>
      <p className="mt-2 truncate rounded-lg bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ink-3">{url}</p>
      <div className="mt-3 flex items-center justify-between">
        <Badge tone={state.tone} dot>
          {state.label}
        </Badge>
        <Button size="sm" onClick={run} loading={test === 'testing'}>
          Probar conexión
        </Button>
      </div>
      {test === 'ok' && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ok">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Conexión simulada correcta · última sincronización {relTime(s.lastSync)}
        </p>
      )}
      {test === 'fail' && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-bad">
          <XCircle className="h-3.5 w-3.5" />
          No fue posible conectar. Verifica la conexión o actívala.
        </p>
      )}
    </Card>
  )
}
