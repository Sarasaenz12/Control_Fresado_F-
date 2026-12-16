import { LayoutDashboard, ClipboardList, Disc3, AlertTriangle, RotateCcw, BarChart3, History, Settings, Boxes } from 'lucide-react'

/** Secciones del menú lateral y de «Más» en el celular. */
export const NAV = [
  {
    section: 'General',
    items: [
      { to: '/', label: 'Inicio', icon: LayoutDashboard },
      { to: '/ordenes', label: 'Órdenes', icon: ClipboardList },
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
  { section: 'Administración', items: [{ to: '/configuracion', label: 'Configuración', icon: Settings }] },
]

/** Accesos fijos de la barra inferior en el celular; el resto queda en «Más». */
export const MOBILE_TABS = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard },
  { to: '/ordenes', label: 'Órdenes', icon: ClipboardList },
  { to: '/discos', label: 'Discos', icon: Disc3 },
  { to: '/inventario', label: 'Inventario', icon: Boxes },
]
