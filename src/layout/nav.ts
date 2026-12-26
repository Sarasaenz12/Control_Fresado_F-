import {
  LayoutDashboard,
  ClipboardList,
  Disc3,
  AlertTriangle,
  RotateCcw,
  BarChart3,
  History,
  Settings,
  Boxes,
  Factory,
  Tags,
  Users,
  Wallet,
} from 'lucide-react'
import { USE_API } from '../services/dataSource'
import { canAccess, homeOf } from '../domain/access'
import type { RoleApi } from '../domain/usersApi'

/** Secciones del menú lateral y de «Más» en el celular. */
export const NAV = [
  {
    section: 'General',
    items: [
      { to: '/', label: 'Inicio', icon: LayoutDashboard },
      { to: '/ordenes', label: 'Órdenes', icon: ClipboardList },
      // El tablero y los pagos solo existen con el servidor.
      ...(USE_API
        ? [
            { to: '/produccion', label: 'Producción', icon: Factory },
            { to: '/pagos', label: 'Pagos', icon: Wallet },
          ]
        : []),
    ],
  },
  {
    section: 'Control de fresado',
    items: [
      { to: '/discos', label: 'Discos', icon: Disc3 },
      { to: '/inventario', label: 'Inventario', icon: Boxes },
      { to: '/discrepancias', label: 'Discrepancias', icon: AlertTriangle },
      { to: '/reprocesos', label: 'Reprocesos', icon: RotateCcw },
    ],
  },
  {
    section: 'Análisis',
    items: [
      { to: '/reportes', label: 'Reportes', icon: BarChart3 },
      { to: '/historial', label: 'Historial', icon: History },
    ],
  },
  {
    section: 'Administración',
    items: [
      // Los clientes y el catálogo de productos y precios también viven solo en el servidor.
      ...(USE_API
        ? [
            { to: '/clientes', label: 'Clientes', icon: Users },
            { to: '/productos', label: 'Productos', icon: Tags },
          ]
        : []),
      { to: '/configuracion', label: 'Configuración', icon: Settings },
    ],
  },
]

/** Accesos fijos de la barra inferior en el celular; el resto queda en «Más». */
export const MOBILE_TABS = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard },
  { to: '/ordenes', label: 'Órdenes', icon: ClipboardList },
  { to: '/discos', label: 'Discos', icon: Disc3 },
  { to: '/inventario', label: 'Inventario', icon: Boxes },
]

const visible = (role: RoleApi) => (item: { to: string }) => canAccess(role, item.to) && (item.to !== '/' || homeOf(role) === '/')

/** El menú de cada rol: solo las secciones con algo que pueda abrir. */
export const navFor = (role: RoleApi) => NAV.map((g) => ({ ...g, items: g.items.filter(visible(role)) })).filter((g) => g.items.length > 0)

/** Accesos del celular: los fijos para Camila; para los demás, todo su menú, que cabe. */
export const mobileTabsFor = (role: RoleApi) => (role === 'ADMIN' ? MOBILE_TABS : navFor(role).flatMap((g) => g.items))
