/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Dirección del backend, sin «/api» (ver `.env.example`). */
  readonly VITE_API_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
