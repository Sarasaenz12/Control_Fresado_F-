import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { AppState, OrderLine } from '../models/types'
import { isMillable, lineRecords, orderStatus, validQty } from './rules'
import { assessVerification, changeMode, lineBlockReason, remainingQty, verifiableOrders, verificationResult } from './verification'

const s = buildSeed()
const order = s.orders.find((o) => o.lines.some((l) => isMillable(s, l) && l.authorized > 0 && validQty(s, l) === 0))!
const line = order.lines.find((l) => isMillable(s, l) && l.authorized > 0 && validQty(s, l) === 0)!
const inUse = s.discs.filter((d) => d.status === 'en_uso')
const disc = inUse[0]
const DAY = '2026-12-18'
const opts = { mode: 'uno' as const, milledAt: DAY, dupOk: false, day: DAY }

describe('remainingQty', () => {
  it('lo autorizado que falta, nunca negativo', () => {
    expect(remainingQty(s, line)).toBe(line.authorized)
    expect(remainingQty(s, { ...line, authorized: 0 })).toBe(0)
  })
})

describe('lineBlockReason', () => {
  it('explica por qué un procedimiento no se puede verificar', () => {
    const noMill = s.catalogs.procedures.find((p) => !p.requiresMilling)
    if (noMill) expect(lineBlockReason(s, { ...line, procedure: noMill.id })).toBe('No requiere fresado')
    expect(lineBlockReason(s, { ...line, authStatus: 'pendiente_cotizacion' })).toBe('Pendiente de cotización: no autorizado aún')
    expect(lineBlockReason(s, { ...line, authStatus: 'rechazado' })).toBe('Procedimiento rechazado')
    expect(lineBlockReason(s, line)).toBe('')
  })
})

describe('assessVerification', () => {
  it('suma lo de esta verificación a lo anterior y calcula la diferencia', () => {
    const a = assessVerification(s, line, [{ key: 1, disc: disc.id, qty: line.authorized + 2 }], opts)
    expect(a.thisQty).toBe(line.authorized + 2)
    expect(a.totalValid).toBe(line.authorized + 2)
    expect(a.diff).toBe(2)
    expect(a.discIds).toEqual([disc.id])
    expect(a.errors).toEqual([])
  })

  it('sin disco, con cantidad 0 o discos repetidos no deja avanzar', () => {
    expect(assessVerification(s, line, [{ key: 1, disc: '', qty: 1 }], opts).errors[0]).toMatch(/Indica el número de disco/)
    expect(assessVerification(s, line, [{ key: 1, disc: disc.id, qty: 0 }], opts).errors).toContain('Cada disco debe tener al menos 1 unidad fresada.')
    expect(assessVerification(s, line, [{ key: 1, disc: disc.id, qty: -1 }], opts).errors).toContain('No se permiten cantidades negativas.')
    const rep = assessVerification(
      s,
      line,
      [
        { key: 1, disc: disc.id, qty: 1 },
        { key: 2, disc: disc.id, qty: 1 },
      ],
      { ...opts, mode: 'varios' },
    )
    expect(rep.errors).toContain('Hay discos repetidos: combina sus cantidades en una sola fila.')
  })

  it('un disco disponible no se puede usar todavía', () => {
    const avail = s.discs.find((d) => d.status === 'disponible')!
    expect(assessVerification(s, line, [{ key: 1, disc: avail.id, qty: 1 }], opts).errors[0]).toMatch(/sigue en el inventario disponible/)
  })

  it('«aún no fresado» no cuenta entradas ni errores', () => {
    const a = assessVerification(s, line, [{ key: 1, disc: '', qty: 0 }], { ...opts, mode: 'ninguno' })
    expect(a.thisQty).toBe(0)
    expect(a.errors).toEqual([])
    expect(a.diff).toBe(-line.authorized)
  })

  it('detecta el registro duplicado del mismo día salvo que se confirme', () => {
    const rec = { id: 'r-dup', lineId: line.id, orderId: order.id, discId: disc.id, qty: 2, registeredAt: DAY + 'T10:00:00', voided: false }
    const st = { ...s, records: [...s.records, rec] } as unknown as AppState
    expect(lineRecords(st, line)).toHaveLength(1)
    const e = [{ key: 1, disc: disc.id, qty: 2 }]
    const a = assessVerification(st, line, e, opts)
    expect(a.duplicate).toBe(true)
    expect(a.errors).toContain('Posible registro duplicado: ya existe hoy un registro idéntico para este procedimiento.')
    expect(assessVerification(st, line, e, { ...opts, dupOk: true }).errors).toEqual([])
    expect(assessVerification(st, line, e, { ...opts, day: '2026-12-19' }).duplicate).toBe(false)
  })

  it('avisa si se combinan áreas o el material no coincide', () => {
    const other = inUse.find((d) => d.area !== disc.area)
    if (other) {
      const a = assessVerification(
        s,
        line,
        [
          { key: 1, disc: disc.id, qty: 1 },
          { key: 2, disc: other.id, qty: 1 },
        ],
        { ...opts, mode: 'varios' },
      )
      expect(a.areas.size).toBe(2)
    }
    const l: OrderLine = { ...line, material: 'otro-material' }
    expect(assessVerification(s, l, [{ key: 1, disc: disc.id, qty: 1 }], opts).matMismatch).toHaveLength(1)
    expect(assessVerification(s, { ...line, material: undefined }, [{ key: 1, disc: disc.id, qty: 1 }], opts).matMismatch).toEqual([])
  })
})

describe('verificationResult', () => {
  it('texto y tono del resultado', () => {
    expect(verificationResult('ninguno', -3)).toEqual({ tone: 'info', text: 'Resultado: sigue pendiente' })
    expect(verificationResult('uno', 0)).toEqual({ tone: 'ok', text: 'Resultado: verificación completa' })
    expect(verificationResult('uno', -2).text).toBe('Resultado: faltan 2 u. → se registrará una discrepancia')
    expect(verificationResult('varios', 1)).toEqual({ tone: 'bad', text: 'Resultado: sobran 1 u. → se registrará una discrepancia' })
  })
})

describe('changeMode', () => {
  const one = [{ key: 1, disc: 'd1', qty: 3 }]
  it('varios agrega una fila vacía; uno suma todo en la primera fila', () => {
    expect(changeMode(one, 'varios', 9)).toEqual([...one, { key: 9, disc: '', qty: 0 }])
    const two = [...one, { key: 2, disc: 'd2', qty: 4 }]
    expect(changeMode(two, 'varios', 9)).toBe(two)
    expect(changeMode(two, 'uno', 9)).toEqual([{ key: 1, disc: 'd1', qty: 7 }])
    expect(changeMode(two, 'ninguno', 9)).toBe(two)
  })
})

describe('verifiableOrders', () => {
  it('solo órdenes por verificar, buscando por número o paciente', () => {
    const all = verifiableOrders(s, '')
    expect(all.every((o) => ['pendiente', 'parcial', 'discrepancias'].includes(orderStatus(s, o)))).toBe(true)
    expect(all.length).toBeGreaterThan(0)
    expect(verifiableOrders(s, all[0].id).map((o) => o.id)).toContain(all[0].id)
    expect(verifiableOrders(s, 'zzz-no-existe')).toEqual([])
  })
})
