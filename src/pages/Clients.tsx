// ===== Clientes: doctores y técnicos que piden =====
import { Users } from 'lucide-react'
import { Empty } from '../components/ui'
import { ClientsFromApi } from '../components/clients-api'
import { USE_API } from '../services/dataSource'

/** `/clientes`. Solo existe con el servidor. */
export function ClientsPage() {
  if (!USE_API) return <Empty icon={Users} title="Clientes" body="Disponible al conectar la app con el servidor (VITE_DATA_SOURCE=api)." />
  return <ClientsFromApi />
}
