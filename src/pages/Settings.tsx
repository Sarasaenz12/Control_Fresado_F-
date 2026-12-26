// ===== Configuración: catálogos, preferencias generales, integraciones e importaciones =====
import { useEffect, useState } from 'react'
import { FileText, ListTree, PlugZap, Upload, User, Users } from 'lucide-react'
import { IntegrationsPage } from './Integrations'
import { ImportsPage } from './Imports'
import { go } from '../store/store'
import { PageHeader, Tabs } from '../components/ui'
import { CatalogsPanel, GeneralSettings } from '../components/settings'
import { CatalogsFromApi, LabProfileFromApi, UsersFromApi } from '../components/settings-api'
import { USE_API } from '../services/dataSource'
import { settingsTab, type SettingsTab } from '../domain/catalogAdmin'

export function SettingsPage({ tab: initial }: { tab?: string }) {
  const [tab, setTab] = useState<SettingsTab>(settingsTab(initial, USE_API))
  useEffect(() => setTab(settingsTab(initial, USE_API)), [initial])
  return (
    <div className="anim-in">
      <PageHeader title="Configuración" subtitle="Catálogos, preferencias, integraciones e importaciones del aplicativo." />
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={(v) => go(v === 'catalogos' ? '/configuracion' : '/configuracion?tab=' + v)}
          tabs={[
            { value: 'catalogos', label: 'Catálogos', icon: ListTree },
            // Solo con el servidor: en el prototipo no hay cuentas reales ni facturas.
            ...(USE_API
              ? [
                  { value: 'usuarios' as const, label: 'Usuarios', icon: Users },
                  { value: 'papeles' as const, label: 'Papeles', icon: FileText },
                ]
              : []),
            { value: 'general', label: 'General', icon: User },
            { value: 'integraciones', label: 'Integraciones', icon: PlugZap },
            { value: 'importaciones', label: 'Importaciones', icon: Upload },
          ]}
        />
      </div>
      {/* En modo API los catálogos y referencias salen del servidor; las demás pestañas siguen locales por ahora. */}
      {tab === 'catalogos' && (USE_API ? <CatalogsFromApi /> : <CatalogsPanel />)}
      {tab === 'usuarios' && <UsersFromApi />}
      {tab === 'papeles' && <LabProfileFromApi />}
      {tab === 'general' && <GeneralSettings />}
      {tab === 'integraciones' && <IntegrationsPage embedded />}
      {tab === 'importaciones' && <ImportsPage embedded />}
    </div>
  )
}
