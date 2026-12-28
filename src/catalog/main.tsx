import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { accountService, onSessionExpired, productsService } from './api'
import { SessionProvider } from './session/SessionProvider'
import './styles.css'

const deps = { service: accountService, onSessionExpired }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider deps={deps}>
      <App products={productsService} />
    </SessionProvider>
  </StrictMode>,
)

// Se puede instalar en el celular. Solo ya construida: en desarrollo guardaría versiones viejas.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
