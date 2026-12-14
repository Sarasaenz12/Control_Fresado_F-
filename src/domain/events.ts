import type { AuditEvent } from '../models/types'
import { nowIso, uid } from './labels'

/** Evento de auditoría con id y fecha automáticos (la fecha se puede fijar para registros retrospectivos). */
export const auditEvent = (e: Omit<AuditEvent, 'id' | 'at'> & { at?: string }): AuditEvent => ({ id: uid('E'), at: e.at ?? nowIso(), ...e })
