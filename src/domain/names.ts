// ===== Nombres legibles de catálogos, procedimientos, pacientes y clientes (puros) =====
import type { AppState } from '../models/types'

/** Nombre de una opción de catálogo por id ('—' si no existe). */
export const nm = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name ?? '—'
export const procName = (s: AppState, id: string) => nm(s.catalogs.procedures, id)
/** Nombre del paciente; si no está registrado se muestra su id tal cual. */
export const patientName = (s: AppState, id: string) => s.patients.find((p) => p.id === id)?.name ?? id
export const clientName = (s: AppState, id?: string) => s.clients.find((c) => c.id === id)?.name ?? '—'
export const clientOf = (s: AppState, id?: string) => s.clients.find((c) => c.id === id)
