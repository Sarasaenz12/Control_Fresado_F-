import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { accountService, onSessionExpired, ordersService, productsService } from './api'
import { createFileBox } from './cart/cartStorage'
import { CartProvider } from './cart/CartProvider'
import { SessionProvider } from './session/SessionProvider'
import './styles.css'

const deps = { service: accountService, onSessionExpired }
const fileBox = createFileBox()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider deps={deps}>
      <CartProvider fileBox={fileBox}>
        <App products={productsService} orders={ordersService} />
      </CartProvider>
    </SessionProvider>
  </StrictMode>,
)

// Se puede instalar en el celular. Solo ya construida: en desarrollo guardaría versiones viejas.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
