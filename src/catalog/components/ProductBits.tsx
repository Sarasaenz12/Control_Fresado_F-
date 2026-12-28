// Piezas que comparten la tarjeta y la ficha de un producto.
import { useState } from 'react'
import { fillsFrame } from '../domain/products'

const MAX_STARS = 5

export function Stars({ level }: { level: number | null }) {
  if (!level) return null
  return (
    <div className="badge" role="img" aria-label={`Nivel estético ${level} de ${MAX_STARS}`}>
      <span className="on">{'★'.repeat(level)}</span>
      <span className="off">{'★'.repeat(MAX_STARS - level)}</span>
    </div>
  )
}

/** La foto completa sobre su propio fondo difuminado; si es casi del tamaño del recuadro, lo llena. */
export function Photo({ src, alt, className = '' }: { src: string | null; alt: string; className?: string }) {
  const [shape, setShape] = useState<'loading' | 'fill' | 'whole'>('loading')
  if (!src) return <div className={`ph no-photo ${className}`}>Sin foto</div>
  return (
    <div className={`ph ${shape === 'fill' ? 'fill' : ''} ${className}`}>
      {shape === 'whole' && <div className="bg" style={{ backgroundImage: `url("${src}")` }} />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={({ currentTarget: img }) => setShape(fillsFrame(img.naturalWidth, img.naturalHeight) ? 'fill' : 'whole')}
      />
    </div>
  )
}
