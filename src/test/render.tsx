// Ayudas para probar pantallas completas con el estado real de la app (datos ficticios de la semilla).
import React from 'react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StoreProvider } from '../store/store'
import { Toasts } from '../components/ui'
import { useStore } from '../store/store'

/** La app muestra una pantalla de carga hasta tener el estado: aquí igual, para que las pantallas siempre lo encuentren. */
function Gate({ children }: { children: React.ReactNode }) {
  const { s, toasts, dismissToast } = useStore()
  if (!s) return <p>Cargando…</p>
  return (
    <>
      {children}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}
/** Dibuja una pantalla dentro del almacén de la app. El almacenamiento está simulado en cada prueba (ver `vi.mock`). */
export function renderScreen(ui: React.ReactElement) {
  const user = userEvent.setup()
  return {
    user,
    ...render(
      <StoreProvider>
        <Gate>{ui}</Gate>
      </StoreProvider>,
    ),
  }
}
