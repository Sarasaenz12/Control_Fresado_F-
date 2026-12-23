import { Alert } from '../ui'

/** Hasta el día del cambio se cobra con la hoja de Google; quien edite aquí debe saberlo (decidido el 22-dic-2026).
 * Las órdenes hechas a mano en Vantia sí toman estos precios (23-dic-2026). */
export const NotChargedNotice = () => (
  <Alert tone="warn" title="El formulario de pedidos todavía no usa estos precios">
    Ahí vale el de la hoja de Google. Las órdenes que se crean a mano en Vantia sí toman estos precios.
  </Alert>
)
