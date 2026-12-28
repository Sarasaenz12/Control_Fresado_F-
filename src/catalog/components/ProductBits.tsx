// Piezas que comparten la lista y la ficha de un producto.
import { AESTHETIC_LABEL } from '../domain/products'

const MAX_STARS = 5

export function Stars({ level }: { level: number | null }) {
  if (!level) return null
  return (
    <div className="stars" role="img" aria-label={`Nivel estético ${level} de ${MAX_STARS}: ${AESTHETIC_LABEL[level]}`}>
      {'★'.repeat(level)}
      <span>{'★'.repeat(MAX_STARS - level)}</span>
    </div>
  )
}

/** `alt` vacío cuando el nombre ya está al lado. */
export function Photo({ src, alt = '' }: { src: string | null; alt?: string }) {
  return <div className="photo">{src ? <img src={src} alt={alt} loading="lazy" /> : <span>Sin foto</span>}</div>
}
