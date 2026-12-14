/** Pausa simulada de los servicios locales del prototipo (se va con ellos al migrar cada módulo a la API). */
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
