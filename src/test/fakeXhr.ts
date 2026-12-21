// ===== XMLHttpRequest simulado para pruebas de subidas con avance =====
import { vi } from 'vitest'

/** Lo que la prueba ve de cada subida enviada. */
export interface SentUpload {
  method: string
  url: string
  headers: Record<string, string>
  withCredentials: boolean
  body: unknown
}

/** Respuesta simulada: avance (0..1) que se informa antes, estado y cuerpo; o un fallo de red. */
export interface FakeReply {
  status?: number
  body?: unknown
  progress?: number[]
  networkError?: boolean
  /** Milisegundos entre el avance y la respuesta (para ver la barra en pantalla). */
  delayMs?: number
}

/** Reemplaza `XMLHttpRequest` global; `reply` decide la respuesta de cada envío. Devuelve los envíos hechos. */
export function installFakeXhr(reply: (req: SentUpload) => FakeReply) {
  const sent: SentUpload[] = []
  class FakeXhr {
    upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    status = 0
    responseText = ''
    withCredentials = false
    private method = ''
    private url = ''
    private headers: Record<string, string> = {}

    open(method: string, url: string) {
      this.method = method
      this.url = url
    }

    setRequestHeader(name: string, value: string) {
      this.headers[name.toLowerCase()] = value
    }

    send(body: unknown) {
      const req: SentUpload = { method: this.method, url: this.url, headers: { ...this.headers }, withCredentials: this.withCredentials, body }
      sent.push(req)
      const r = reply(req)
      setTimeout(() => {
        for (const p of r.progress ?? []) this.upload.onprogress?.({ lengthComputable: true, loaded: p * 100, total: 100 })
        setTimeout(() => {
          if (r.networkError) return this.onerror?.()
          this.status = r.status ?? 200
          this.responseText = r.body === undefined ? '' : JSON.stringify(r.body)
          this.onload?.()
        }, r.delayMs ?? 0)
      }, 0)
    }
  }
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  return sent
}
