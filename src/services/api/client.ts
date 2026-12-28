// ===== Cliente HTTP de la API =====
// Tipado por el OpenAPI del backend (schema.d.ts, `npm run api:types`). El token de acceso vive solo en memoria;
// el de refresco viaja en una cookie HttpOnly que el navegador maneja (por eso `credentials: 'include'`).
import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'
import { ApiError, toApiError } from './errors'

export interface ApiOptions {
  /** Dirección del backend, p. ej. `http://localhost:3000` (sin barra final ni `/api`: las rutas del contrato ya la traen). */
  baseUrl: string
  /** Dónde se entra y se renueva la sesión: la de los trabajadores o la de los clientes del catálogo. */
  sessionPath?: '/api/auth' | '/api/portal/auth'
  /** Para pruebas o para cambiar el `fetch` global. */
  fetch?: typeof fetch
  /** Se llama cuando la sesión no se pudo renovar: la app debe llevar a iniciar sesión. */
  onSessionExpired?: () => void
}

/** Rutas de sesión: un 401 aquí no se intenta renovar (sería un bucle). */
const SESSION_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout']

export function createApi({ baseUrl, sessionPath = '/api/auth', fetch: fetchImpl, onSessionExpired }: ApiOptions) {
  const root = baseUrl.replace(/\/+$/, '')
  const doFetch: typeof fetch = (...args) => (fetchImpl ?? fetch)(...args)
  let accessToken: string | null = null
  let refreshing: Promise<boolean> | null = null
  /** Copia de cada petición para poder repetirla tras renovar la sesión (el cuerpo solo se lee una vez). */
  const copies = new WeakMap<Request, Request>()

  const client = createClient<paths>({ baseUrl: root, credentials: 'include', fetch: (r) => doFetch(r) })

  /** Pide un token de acceso nuevo con la cookie de refresco. Varias llamadas a la vez comparten una sola petición. */
  function refreshSession(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        const res = await doFetch(`${root}${sessionPath}/refresh`, { method: 'POST', credentials: 'include' })
        if (!res.ok) return false
        const body = (await res.json()) as { accessToken?: unknown }
        if (typeof body.accessToken !== 'string') return false
        accessToken = body.accessToken
        return true
      } catch {
        return false
      } finally {
        refreshing = null
      }
    })()
    return refreshing
  }

  const middleware: Middleware = {
    onRequest({ request }) {
      copies.set(request, request.clone())
      if (accessToken) request.headers.set('Authorization', `Bearer ${accessToken}`)
      return request
    },
    async onResponse({ request, response }) {
      const { pathname } = new URL(request.url)
      if (response.status !== 401 || SESSION_PATHS.some((p) => pathname.endsWith(p))) return undefined
      const original = copies.get(request)
      if (!original || !(await refreshSession())) {
        accessToken = null
        onSessionExpired?.()
        return undefined
      }
      const retry = new Request(original)
      retry.headers.set('Authorization', `Bearer ${accessToken}`)
      return doFetch(retry)
    },
  }
  client.use(middleware)

  return {
    client,
    setAccessToken: (token: string | null) => {
      accessToken = token
    },
    hasAccessToken: () => accessToken !== null,
    refreshSession,
    /**
     * Espera una llamada del cliente y devuelve sus datos, o lanza `ApiError` con un mensaje en español
     * (400 / 401 / 403 / 404 / 409 / 429 / 5xx y falta de conexión).
     */
    async unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
      let result: { data?: T; error?: unknown; response: Response }
      try {
        result = await call
      } catch (error) {
        throw toApiError(error)
      }
      if (result.error !== undefined || !result.response.ok) throw toApiError(result.error, result.response.status)
      return result.data as T
    },
    /**
     * Sube un formulario (multipart) informando el avance en porcentaje. Va por XMLHttpRequest porque `fetch` no
     * informa el avance de lo que se envía. Mismo token, mismas cookies y misma renovación ante un 401.
     */
    async upload<T>(method: 'POST' | 'PUT', path: string, form: FormData, onProgress?: (percent: number) => void): Promise<T> {
      let res = await sendForm(method, `${root}${path}`, form, accessToken, onProgress)
      if (res.status === 401) {
        if (await refreshSession()) res = await sendForm(method, `${root}${path}`, form, accessToken, onProgress)
        else {
          accessToken = null
          onSessionExpired?.()
        }
      }
      if (res.status < 200 || res.status >= 300) throw toApiError(res.body, res.status)
      return res.body as T
    },
  }
}

/** Un envío con XMLHttpRequest: resuelve con el estado y el cuerpo (JSON si lo hay); sin red, `ApiError` de conexión. */
function sendForm(method: string, url: string, form: FormData, token: string | null, onProgress?: (percent: number) => void) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    xhr.withCredentials = true
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => resolve({ status: xhr.status, body: parseJson(xhr.responseText) })
    xhr.onerror = () => reject(toApiError(new TypeError('network')))
    xhr.send(form)
  })
}

const parseJson = (text: string): unknown => {
  try {
    return text ? JSON.parse(text) : undefined
  } catch {
    return undefined
  }
}

export type Api = ReturnType<typeof createApi>
export { ApiError }
