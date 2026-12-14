import { createApi } from './client'

/** La dirección del backend viene del entorno (`VITE_API_URL`, ver `.env.example`); sin ella, el backend local. */
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export const api = createApi({ baseUrl: API_URL })
export { ApiError, messageFor, toApiError } from './errors'
export type { ErrorBody } from './errors'
