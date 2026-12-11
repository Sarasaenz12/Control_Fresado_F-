// ===== Exportaciones locales (funcionan sin servidor) =====
import * as XLSX from 'xlsx'
import type { AppState, Disc, Filters, MillingRecord } from '../models/types'
import type { Point } from '../domain/analytics'
import { applyFilters } from '../domain/analytics'
import { orderStatus } from '../domain/rules'
import { STOCK_LABEL, discUsage, stockLevels } from '../domain/inventory'
import { VERIF_LABEL, fdate, fdatetime, today } from '../domain/labels'

const nm = (l: { id: string; name: string }[], id?: string) => l.find((x) => x.id === id)?.name ?? ''

function recordRow(s: AppState, r: MillingRecord) {
  const d = s.discs.find((x) => x.id === r.discId)
  const o = r.orderId ? s.orders.find((x) => x.id === r.orderId) : undefined
  return {
    Orden: r.orderId ?? 'Histórico sin orden',
    Paciente: o ? s.patients.find((p) => p.id === o.patient)?.name : '',
    'Cliente / doctor': o ? s.clients.find((c) => c.id === o.client)?.name : '',
    Procedimiento: nm(s.catalogs.procedures, r.procedure),
    Cantidad: r.qty,
    Disco: d?.number ?? 'Sin número',
    Referencia: s.catalogs.references.find((x) => x.id === d?.reference)?.name ?? '',
    Material: nm(s.catalogs.materials, d?.material),
    Marca: nm(s.catalogs.brands, d?.brand),
    Color: nm(s.catalogs.colors, d?.color),
    Altura: nm(s.catalogs.thicknesses, d?.thickness),
    Área: nm(s.catalogs.areas, d?.area),
    'Fecha de fresado': r.milledAt ? fdate(r.milledAt) : '',
    'Fecha de registro': fdatetime(r.registeredAt),
    'Estado orden': o ? VERIF_LABEL[orderStatus(s, o)] : '',
    Procedencia: r.source === 'historico' ? (r.historicSource ?? 'Importado') : 'Aplicativo',
    Anulado: r.voided ? `Sí: ${r.voided.reason}` : 'No',
    Observaciones: r.notes ?? '',
  }
}

export function exportRecordsXlsx(s: AppState, records: MillingRecord[], name: string) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(records.map((r) => recordRow(s, r))), 'Fresados')
  XLSX.writeFile(wb, `${name}_${today()}.xlsx`)
}

/** Registros detallados que respetan los filtros de un reporte. */
export function exportFilteredXlsx(
  s: AppState,
  f: Filters,
  name: string,
  summary?: { title: string; data: Point[]; valueName: string }[],
  tables?: { title: string; rows: Record<string, unknown>[] }[],
  inventory?: boolean,
) {
  const recs = s.records.filter((r) => {
    if (r.voided) return false
    const d = s.discs.find((x) => x.id === r.discId)
    const o = r.orderId ? s.orders.find((x) => x.id === r.orderId) : undefined
    const row = {
      date: (r.milledAt ?? r.registeredAt).slice(0, 10),
      procedure: r.procedure,
      material: d?.material,
      brand: d?.brand,
      color: d?.color,
      thickness: d?.thickness,
      area: d?.area,
      client: o?.client,
      disc: r.discId,
      status: o ? orderStatus(s, o) : 'historico',
      physical: 0,
      valid: 0,
      reprocess: 0,
    }
    return applyFilters([row], f).length > 0
  })
  const wb = XLSX.utils.book_new()
  if (inventory) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows(s)), 'Existencias')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.discs.filter((d) => d.status !== 'disponible').map((d) => inventoryRow(s, d))), 'Discos')
  } else XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recs.map((r) => recordRow(s, r))), 'Registros')
  tables?.forEach((t) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(t.rows.map(({ label, ...r }) => ({ Grupo: label, ...r }))), t.title.slice(0, 31)),
  )
  summary?.forEach((sm, i) =>
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sm.data.map((p) => ({ Grupo: p.label, [sm.valueName]: p.value }))),
      (i + 1 + ' ' + sm.title).slice(0, 31).replace(/[\\/?*[\]:]/g, ''),
    ),
  )
  const filt = Object.entries(f)
    .filter(([, v]) => v)
    .map(([k, v]) => ({ Filtro: k, Valor: v }))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filt.length ? filt : [{ Filtro: 'Sin filtros', Valor: '' }]), 'Filtros')
  XLSX.writeFile(wb, `${name}_${today()}.xlsx`)
  return inventory ? s.discs.length : recs.length
}

/** Existencias por referencia (una fila por referencia, sin identificadores internos). */
export function stockRows(s: AppState) {
  return stockLevels(s).map(({ r, qty, min, state }) => ({
    Referencia: r.name,
    Material: nm(s.catalogs.materials, r.material),
    Marca: nm(s.catalogs.brands, r.brand),
    Tipo: nm(s.catalogs.discTypes, r.type),
    Diámetro: nm(s.catalogs.diameters, r.diameter),
    Altura: nm(s.catalogs.thicknesses, r.thickness),
    Color: nm(s.catalogs.colors, r.color),
    Disponibles: qty,
    'Stock mínimo': min,
    Estado: STOCK_LABEL[state],
  }))
}

/** Fila de exportación de un disco entregado (por número; el identificador interno no se exporta). */
export function inventoryRow(s: AppState, d: Disc) {
  const r = s.catalogs.references.find((x) => x.id === d.reference)
  const days =
    d.deliveredAt && (d.finishedAt || d.status === 'en_uso')
      ? Math.round((new Date((d.finishedAt ?? today()).slice(0, 10)).getTime() - new Date(d.deliveredAt.slice(0, 10)).getTime()) / 864e5)
      : ''
  return {
    'Número de disco': d.number ?? 'Pendiente de asignar',
    Estado: ({ disponible: 'Disponible', en_uso: 'En utilización', retirado: 'Retirado', eliminado: 'Eliminado' } as const)[d.status],
    Referencia: r?.name ?? '',
    'Código comercial': r?.code ?? '',
    Material: nm(s.catalogs.materials, d.material),
    Marca: nm(s.catalogs.brands, d.brand),
    Tipo: nm(s.catalogs.discTypes, d.type),
    Color: nm(s.catalogs.colors, d.color),
    Altura: nm(s.catalogs.thicknesses, d.thickness),
    Área: nm(s.catalogs.areas, d.area),
    Proveedor: nm(s.catalogs.suppliers, d.supplier),
    'Fecha de ingreso': d.receivedAt ? fdate(d.receivedAt) : '',
    'Fecha de entrega': d.deliveredAt ? fdate(d.deliveredAt) : '',
    Recibe: d.deliveredTo ?? '',
    'Fecha final': d.finishedAt ? fdate(d.finishedAt) : '',
    'Días de utilización': days,
    'Motivo de retiro': nm(s.catalogs.retireReasons, d.retireReason),
    'Unidades fresadas': discUsage(s, d.id).units,
    Origen: d.origin === 'ingreso' ? 'Ingreso registrado' : 'Ingreso no documentado',
  }
}

/** PDF: usa el diálogo de impresión del navegador («Guardar como PDF»). */
export function exportPdf() {
  window.print()
}
