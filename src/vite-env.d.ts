/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Dirección del backend, sin «/api» (ver `.env.example`). */
  readonly VITE_API_URL?: string
  /** `api` = los módulos migrados leen del backend; otro valor (o ninguno) = datos locales del prototipo. */
  readonly VITE_DATA_SOURCE?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
