// Los íconos del catálogo. Son adorno: el nombre lo pone quien los usa.
import { useId } from 'react'

/** El carrito de VANTIA: una muelita que es la canasta, tejida en dorado. Va siempre sobre negro. */
export function BasketIcon() {
  const gold = useId() // sale dos veces en la página: cada una con su degradado
  return (
    <svg viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9b0" />
        <stop offset="0.45" stopColor="#e8b94e" />
        <stop offset="1" stopColor="#b9821f" />
      </linearGradient>
      <path d="M12.5 25C12.5 11 20.5 4.5 32 4.5S51.5 11 51.5 25" stroke="#d49e2e" strokeWidth="4.6" />
      <path d="M14 25c5.5-4.5 12-2 18-2s12.5-2.5 18 2l-8 6H22z" fill="#7a5510" />
      <path
        d="M13.5 23.5c6.5 0 9.5 7 18.5 7s12-7 18.5-7c4.7 0 6.3 4 6 8-.4 5.5-4.8 9-6.1 15.5C49.2 53.5 47.5 61 43.4 61 38 61 38.5 48 32 48s-6 13-11.4 13c-4.1 0-5.8-7.5-7-14C12.3 40.5 7.9 37 7.5 31.5c-.3-4 1.3-8 6-8z"
        fill={`url(#${gold})`}
      />
      <path
        d="M9 35.5q23 6 46 0M12.5 43q19.5 4.5 39 0M14.6 51q5.5 1.5 12 .8M49.4 51q-5.5 1.5-12 .8M24 38.5V44M40 38.5V44M32 45.5V48M18.5 44.5l.6 7M45.5 44.5l-.6 7"
        stroke="#08080a"
        strokeWidth="2"
      />
    </svg>
  )
}

export const AccountIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c.6-4 3.5-6 7.5-6s6.9 2 7.5 6" />
  </svg>
)
