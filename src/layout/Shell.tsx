import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  LayoutDashboard,
  ClipboardList,
  Disc3,
  AlertTriangle,
  RotateCcw,
  BarChart3,
  PieChart,
  History,
  Upload,
  PlugZap,
  Settings,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Wifi,
  WifiOff,
  RefreshCw,
  CloudUpload,
  MoreHorizontal,
  X,
  FileText,
  User,
  ChevronDown,
  GitCompareArrows,
  Boxes,
  Bell,
} from 'lucide-react'
import { referenceFull, restockList } from '../domain/inventory'
import { go, useApp, useRoute } from '../store/store'
import { cx, IconButton, Toggle, Badge } from '../components/ui'
import { focusOnMount } from '../components/focus'
import { Logo, patientName, clientName, VerifBadge } from '../components/domain'
import { orderStatus } from '../domain/rules'
import { relTime } from '../domain/labels'

const NAV = [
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

const isActive = (path: string, to: string) =>
  to === '/'
    ? path === '/' || path === ''
    : path.startsWith(to) ||
      (to === '/configuracion' && (path.startsWith('/integraciones') || path.startsWith('/importaciones'))) ||
      (to === '/reportes' && path.startsWith('/graficas'))

export function Shell({ children, onLogout }: { children: React.ReactNode; onLogout: () => void }) {
  const { s, act } = useApp()
  const { path } = useRoute()
  const collapsed = s.settings.sidebarCollapsed
  const [more, setMore] = useState(false)
  useEffect(() => setMore(false), [path])
  const counts: Record<string, number> = {
    '/discrepancias': s.discrepancies.filter((d) => d.status === 'abierta').length,
    '/ordenes': s.reviewDocs.filter((d) => d.status === 'pendiente').length,
  }
  const openConflicts = s.conflicts.filter((c) => c.status === 'abierto').length

  return (
    <div className="min-h-full">
      {/* Barra lateral (computador / tablet) */}
      <aside
        className={cx(
          'no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 md:flex',
          collapsed ? 'w-[72px]' : 'w-[248px]',
        )}
      >
        <div className={cx('flex h-16 items-center', collapsed ? 'justify-center' : 'px-5')}>
          <Logo compact={collapsed} />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV.map((g) => (
            <div key={g.section} className="mt-4 first:mt-1">
              {!collapsed ? (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">{g.section}</p>
              ) : (
                <div className="mx-3 mb-2 h-px bg-line" />
              )}
              {g.items.map((it) => {
                const active = isActive(path, it.to)
                const c = counts[it.to]
                return (
                  <a
                    key={it.to}
                    href={'#' + it.to}
                    title={collapsed ? it.label : undefined}
                    className={cx(
                      'group relative mb-0.5 flex h-10 items-center gap-3 rounded-xl text-sm font-medium transition',
                      collapsed ? 'justify-center' : 'px-3',
                      active ? 'bg-brand text-white shadow-sm' : 'text-ink-2 hover:bg-canvas hover:text-ink',
                    )}
                  >
                    <it.icon className={cx('h-[18px] w-[18px] shrink-0', active && 'text-[#A99CF8]')} />
                    {!collapsed && <span className="flex-1">{it.label}</span>}
                    {!!c &&
                      (collapsed ? (
                        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-bad" />
                      ) : (
                        <span className={cx('rounded-full px-1.5 text-[10px] font-bold', active ? 'bg-accent text-white' : 'bg-bad-bg text-bad')}>{c}</span>
                      ))}
                  </a>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <button
            onClick={() => act.updateSettings({ sidebarCollapsed: !collapsed })}
            className={cx(
              'flex h-9 w-full items-center gap-2 rounded-xl text-xs font-medium text-ink-2 hover:bg-canvas',
              collapsed ? 'justify-center' : 'px-3',
            )}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronsLeft className="h-4 w-4" />
                Colapsar menú
              </>
            )}
          </button>
        </div>
      </aside>

      <div className={cx('flex min-h-full flex-col transition-[padding] duration-200', collapsed ? 'md:pl-[72px]' : 'md:pl-[248px]')}>
        <Topbar onLogout={onLogout} />
        {openConflicts > 0 && !path.startsWith('/conflictos') && (
          <a href="#/conflictos" className="no-print mx-4 mt-3 flex items-center gap-3 rounded-xl bg-warn-bg px-4 py-2.5 text-sm text-warn sm:mx-6">
            <GitCompareArrows className="h-4 w-4" />
            <span className="flex-1">
              <b>{openConflicts} conflicto(s)</b> entre la información local y la remota requieren revisión.
            </span>
            <span className="font-semibold underline">Revisar</span>
          </a>
        )}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10">{children}</main>
      </div>

      {/* Navegación inferior (celular) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur pb-safe md:hidden">
        <div className="grid grid-cols-5">
          {[
            { to: '/', label: 'Inicio', icon: LayoutDashboard },
            { to: '/ordenes', label: 'Órdenes', icon: ClipboardList },
            { to: '/discos', label: 'Discos', icon: Disc3 },
            { to: '/inventario', label: 'Inventario', icon: Boxes },
          ].map((it) => {
            const active = isActive(path, it.to)
            return (
              <a
                key={it.to}
                href={'#' + it.to}
                className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', active ? 'text-brand' : 'text-ink-3')}
              >
                <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', active && 'bg-accent-100 text-accent-600')}>
                  <it.icon className="h-5 w-5" />
                </span>
                {it.label}
              </a>
            )
          })}
          <button
            onClick={() => setMore(true)}
            className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', more ? 'text-brand' : 'text-ink-3')}
          >
            <span className="relative flex h-8 w-12 items-center justify-center rounded-full">
              <MoreHorizontal className="h-5 w-5" />
              {counts['/discrepancias'] > 0 && <span className="absolute right-2.5 top-1 h-2 w-2 rounded-full bg-bad" />}
            </span>
            Más
          </button>
        </div>
      </nav>
      {more && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-ink/30 anim-in" role="presentation" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-surface p-4 pb-safe shadow-pop anim-up">
            <div className="mb-3 flex items-center justify-between">
              <Logo />
              <IconButton icon={X} label="Cerrar" onClick={() => setMore(false)} />
            </div>
            {NAV.map((g) => (
              <div key={g.section} className="mb-3">
                <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">{g.section}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.items.map((it) => (
                    <a
                      key={it.to}
                      href={'#' + it.to}
                      className={cx(
                        'relative flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold',
                        isActive(path, it.to) ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2',
                      )}
                    >
                      <it.icon className="h-5 w-5" />
                      {it.label}
                      {!!counts[it.to] && <span className="absolute right-2 top-2 rounded-full bg-bad px-1.5 text-[10px] text-white">{counts[it.to]}</span>}
                    </a>
                  ))}
                </div>
              </div>
            ))}
            <button
              onClick={onLogout}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-semibold text-bad"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Campanita de avisos: referencias agotadas o con stock bajo. */
function AlertsBell() {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const list = restockList(s)
  const out = list.filter((x) => x.state === 'agotado').length
  const goTo = (path: string) => {
    setOpen(false)
    go(path)
  }
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label={list.length ? `Avisos (${list.length})` : 'Avisos'}
        title="Avisos"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-2 transition hover:bg-surface hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" />
        {list.length > 0 && (
          <span
            className={cx(
              'absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-canvas',
              out ? 'bg-bad' : 'bg-warn',
            )}
          >
            {list.length}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Avisos de inventario"
          className="fixed inset-x-3 top-16 z-30 rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[22rem]"
        >
          <div className="px-3 py-2">
            <p className="text-sm font-semibold">Avisos de inventario</p>
            <p className="text-xs text-ink-3">{list.length ? `${out} agotada(s) · ${list.length - out} con stock bajo` : 'Todo en orden'}</p>
          </div>
          {list.length === 0 ? (
            <p className="px-3 pb-3 text-sm text-ink-2">Todas las referencias tienen existencias por encima del mínimo.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {list.map(({ r, qty, min, state }) => (
                <div key={r.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas">
                  <span className={cx('h-2 w-2 shrink-0 rounded-full', state === 'agotado' ? 'bg-bad' : 'bg-warn')} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{referenceFull(s, r.id)}</p>
                    <p className="text-xs text-ink-3">
                      {state === 'agotado' ? 'Agotada' : 'Stock bajo'} · {qty} disponible(s) · mínimo {min}
                    </p>
                  </div>
                  <button
                    onClick={() => goTo('/inventario?ingreso=' + r.id)}
                    className="shrink-0 rounded-lg border border-line px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-surface hover:text-ink"
                  >
                    Ingreso
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-1 border-t border-line pt-1">
            <button
              onClick={() => goTo('/inventario?estado=reponer')}
              className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-accent-600 hover:bg-canvas"
            >
              Ver todo en Inventario
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Topbar({ onLogout }: { onLogout: () => void }) {
  const { s, connection, act } = useApp()
  const [menu, setMenu] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const hour = new Date().getHours()
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
        <div className="md:hidden">
          <Logo compact />
        </div>
        <div className="hidden min-w-0 flex-1 md:block">
          <GlobalSearch />
        </div>
        <div className="flex-1 md:hidden" />
        <IconButton icon={Search} label="Buscar" className="md:hidden" onClick={() => setSearchOpen(true)} />
        <ConnectionIndicator />
        <AlertsBell />
        <div className="relative">
          <button
            onClick={() => setMenu(!menu)}
            className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-surface"
            aria-haspopup="menu"
            aria-expanded={menu}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white">
              {s.settings.profile.name
                .split(' ')
                .map((x) => x[0])
                .slice(0, 2)
                .join('')}
            </span>
            <span className="hidden text-left leading-tight lg:block">
              <span className="block text-sm font-semibold">{s.settings.profile.name.split(' ')[0]}</span>
              <span className="block text-[11px] text-ink-3">{hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-ink-3 lg:block" />
          </button>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" role="presentation" onClick={() => setMenu(false)} />
              <div role="menu" className="absolute right-0 top-12 z-20 w-64 rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in">
                <div className="px-3 py-2">
                  <p className="text-sm font-semibold">{s.settings.profile.name}</p>
                  <p className="text-xs text-ink-3">{s.settings.profile.email}</p>
                </div>
                <div className="my-1 h-px bg-line" />
                <a href="#/configuracion" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
                  <User className="h-4 w-4" />
                  Perfil y configuración
                </a>
                <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <WifiOff className="h-4 w-4" />
                    <span className="leading-tight">
                      Simular sin conexión<span className="block text-[11px] text-ink-3">Opción de demostración</span>
                    </span>
                  </span>
                  <Toggle
                    checked={connection === 'offline'}
                    label="Simular sin conexión"
                    onChange={(v) => {
                      act.setOnline(!v)
                      setMenu(false)
                    }}
                  />
                </div>
                <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-bad hover:bg-bad-bg">
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-canvas p-4 anim-in md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <GlobalSearch autoFocus onPick={() => setSearchOpen(false)} />
            </div>
            <IconButton icon={X} label="Cerrar búsqueda" onClick={() => setSearchOpen(false)} />
          </div>
        </div>
      )}
    </header>
  )
}

function GlobalSearch({ autoFocus, onPick }: { autoFocus?: boolean; onPick?: () => void }) {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        ref.current?.querySelector('input')?.focus()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const res = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (t.length < 2) return null
    const orders = s.orders
      .filter(
        (o) =>
          o.id.includes(t) ||
          patientName(s, o.patient).toLowerCase().includes(t) ||
          clientName(s, o.client).toLowerCase().includes(t) ||
          s.records.some(
            (r) =>
              r.orderId === o.id && (r.discId.toLowerCase().includes(t) || (s.discs.find((d) => d.id === r.discId)?.number ?? '').toLowerCase().includes(t)),
          ),
      )
      .slice(0, 6)
    const tt = t.replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
    const discs = s.discs
      .filter(
        (d) =>
          d.status !== 'disponible' &&
          [(d.number ?? '').replace(/^#/, ''), d.number ?? '', d.reference ? referenceFull(s, d.reference) : '']
            .join(' ')
            .toLowerCase()
            .includes(tt.replace(/^#/, '')),
      )
      .slice(0, 6)
    const docs = s.reviewDocs.filter((d) => d.status === 'pendiente' && d.fileName.toLowerCase().includes(t)).slice(0, 3)
    return { orders, discs, docs }
  }, [q, s])
  const pick = (to: string) => {
    go(to)
    setQ('')
    setOpen(false)
    onPick?.()
  }
  const empty = res && !res.orders.length && !res.discs.length && !res.docs.length
  return (
    <div ref={ref} className="relative max-w-xl">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
      <input
        ref={autoFocus ? focusOnMount : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Buscar orden, paciente, doctor o disco…"
        className="input h-11 rounded-2xl border-transparent bg-surface pl-10 shadow-card"
        aria-label="Búsqueda global"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line px-1.5 text-[10px] text-ink-3 lg:block">
        Ctrl K
      </kbd>
      {open && res && (
        <div className="absolute left-0 right-0 top-12 z-30 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in">
          {empty && <p className="px-3 py-6 text-center text-sm text-ink-3">Sin resultados para «{q}»</p>}
          {!!res.orders.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Órdenes</p>}
          {res.orders.map((o) => (
            <button
              key={o.id}
              onMouseDown={() => pick('/ordenes/' + o.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand">
                <ClipboardList className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Orden {o.id}</span>
                <span className="block truncate text-xs text-ink-3">
                  {patientName(s, o.patient)} · {clientName(s, o.client)}
                </span>
              </span>
              <VerifBadge s={orderStatus(s, o)} />
            </button>
          ))}
          {!!res.discs.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Discos</p>}
          {res.discs.map((d) => (
            <button
              key={d.id}
              onMouseDown={() => pick('/discos/' + d.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-100 text-brand">
                <Disc3 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{d.number ?? 'Pendiente de asignar'}</span>
                <span className="block truncate text-xs text-ink-3">{d.reference ? referenceFull(s, d.reference) : 'Sin referencia'}</span>
              </span>
            </button>
          ))}
          {!!res.docs.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Documentos en revisión</p>}
          {res.docs.map((d) => (
            <button
              key={d.id}
              onMouseDown={() => pick('/ordenes/revision/' + d.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warn-bg text-warn">
                <FileText className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold">{d.fileName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function ConnectionIndicator() {
  const { s, connection, syncing, act } = useApp()
  const [open, setOpen] = useState(false)
  const pending = s.records.filter((r) => r.pendingSync).length + s.reprocesses.filter((r) => r.pendingSync).length
  const state = connection === 'syncing' || syncing ? 'syncing' : connection === 'offline' ? (pending ? 'pending' : 'offline') : 'online'
  const cfg = {
    online: { label: 'En línea', icon: Wifi, cls: 'text-ok bg-ok-bg' },
    offline: { label: 'Sin conexión', icon: WifiOff, cls: 'text-mute bg-mute-bg' },
    pending: { label: `${pending} cambios pendientes`, icon: CloudUpload, cls: 'text-warn bg-warn-bg' },
    syncing: { label: 'Sincronizando', icon: RefreshCw, cls: 'text-info bg-info-bg' },
  }[state]
  if (state === 'online') return null
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cx('flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold', cfg.cls)}
        aria-label={`Estado de conexión: ${cfg.label}`}
      >
        <cfg.icon className={cx('h-3.5 w-3.5', state === 'syncing' && 'animate-spin')} />
        <span className="hidden sm:inline">{cfg.label}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" role="presentation" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-20 w-72 rounded-2xl border border-line bg-surface p-4 shadow-pop anim-in">
            <p className="text-sm font-semibold">Estado de conexión</p>
            <p className="mt-1 text-xs text-ink-2">Última sincronización con fuentes externas {relTime(s.lastSync)}.</p>
            {pending > 0 && (
              <p className="mt-2 rounded-lg bg-warn-bg px-2.5 py-1.5 text-xs text-warn">
                {pending} registro(s) guardados en el dispositivo esperando conexión.
              </p>
            )}
            <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas px-3 py-2.5">
              <div>
                <p className="text-xs font-semibold">Simular conexión</p>
                <p className="text-[11px] text-ink-3">Opción de demostración</p>
              </div>
              <Toggle
                checked={connection !== 'offline'}
                label="Simular conexión"
                onChange={(v) => {
                  act.setOnline(v)
                  setOpen(false)
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-ink-3">
              <span>Simular conflicto al reconectar</span>
              <Toggle
                checked={s.settings.demo.conflictOnReconnect}
                onChange={(v) => act.updateSettings({ demo: { conflictOnReconnect: v } })}
                label="Simular conflicto"
              />
            </div>
            <Badge tone="brand" className="mt-3">
              Sin notificaciones push
            </Badge>
          </div>
        </>
      )}
    </div>
  )
}
