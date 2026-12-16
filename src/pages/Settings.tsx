// ===== Configuración: catálogos, preferencias generales, integraciones e importaciones =====
import { useEffect, useState } from 'react'
import { ListTree, PlugZap, Upload, User } from 'lucide-react'
import { IntegrationsPage } from './Integrations'
import { ImportsPage } from './Imports'
import { go } from '../store/store'
import { PageHeader, Tabs } from '../components/ui'
import { CatalogsPanel, GeneralSettings } from '../components/settings'
import { settingsTab, type SettingsTab } from '../domain/catalogAdmin'

export function SettingsPage({ tab: initial }: { tab?: string }) {
  const [tab, setTab] = useState<SettingsTab>(settingsTab(initial))
  useEffect(() => setTab(settingsTab(initial)), [initial])
  return (
    <div className="anim-in">
      <PageHeader title="Configuración" subtitle="Catálogos, preferencias, integraciones e importaciones del aplicativo." />
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={(v) => go(v === 'catalogos' ? '/configuracion' : '/configuracion?tab=' + v)}
          tabs={[
            { value: 'catalogos', label: 'Catálogos', icon: ListTree },
            { value: 'general', label: 'General', icon: User },
            { value: 'integraciones', label: 'Integraciones', icon: PlugZap },
            { value: 'importaciones', label: 'Importaciones', icon: Upload },
          ]}
        />
      </div>
      {tab === 'catalogos' && <CatalogsPanel />}
      {tab === 'general' && <GeneralSettings />}
      {tab === 'integraciones' && <IntegrationsPage embedded />}
      {tab === 'importaciones' && <ImportsPage embedded />}
    </div>
  )
}
