import { Frame } from '../components/Frame'
import { Notice } from '../components/fields'

/** Dice lo que el sistema hace hoy. El texto legal definitivo lo escribe un abogado antes de publicar (Ley 1581 de 2012). */
export function DataPolicy() {
  return (
    <Frame title="Datos y cookies">
      <Notice tone="info">Texto provisional: falta la versión revisada por un abogado.</Notice>
      <div className="prose">
        <h2>Qué guardamos</h2>
        <p>Tu nombre, correo, celular, dirección y, si eres odontólogo, tu número de ReTHUS. La contraseña se guarda cifrada: nadie puede leerla.</p>
        <h2>Para qué</h2>
        <p>Para reconocerte, mostrarte tus precios, preparar tus pedidos y comunicarnos contigo sobre ellos.</p>
        <h2>Quién los ve</h2>
        <p>La administración y la recepción de VANTIA.</p>
        <h2>Tus derechos</h2>
        <p>Puedes pedirle a VANTIA conocer, corregir o eliminar tus datos y retirar esta autorización.</p>
        <h2>Cookies</h2>
        <p>Usamos una sola, necesaria para que tu sesión siga abierta. No usamos cookies de publicidad ni de seguimiento.</p>
      </div>
    </Frame>
  )
}
