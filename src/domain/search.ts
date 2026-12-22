// ===== Buscar mientras se escribe (puro) =====

/** Sin tildes ni mayúsculas. */
export const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** ¿El texto tiene todas las palabras buscadas, en cualquier orden? «perez ana» encuentra «Dra. Ana Pérez». */
export function matchesWords(text: string, q: string) {
  const target = plain(text)
  return plain(q)
    .split(/\s+/)
    .every((w) => target.includes(w))
}
