import { Alert } from '../ui'

/** Hasta el día del cambio se cobra con la hoja de Google; quien edite aquí debe saberlo (decidido el 22-dic-2026). */
export const NotChargedNotice = () => (
  <Alert tone="warn" title="Estos precios todavía no se cobran">
    Por ahora vale el precio de la hoja de Google que usa el formulario de pedidos.
  </Alert>
)
