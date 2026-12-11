// Persistencia local (IndexedDB con respaldo en localStorage). Sustituible por una API real.
import { get, set, del } from 'idb-keyval'
import type { AppState } from '../models/types'

const KEY = 'vantia-state'
export async function loadState(): Promise<AppState | null> {
  try {
    const v = await get<AppState>(KEY)
    if (v) return v
  } catch {
    /* IndexedDB no disponible */
  }
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
export async function saveState(s: AppState) {
  try {
    await set(KEY, s)
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      /* sin almacenamiento */
    }
  }
}
export async function clearState() {
  try {
    await del(KEY)
  } catch {
    /* noop */
  }
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* noop */
  }
}
export function storageEstimate(s: AppState) {
  return new Blob([JSON.stringify(s)]).size
}
