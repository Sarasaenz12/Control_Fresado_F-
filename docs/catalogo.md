# Catálogo de pedidos (clientes)

Página de los clientes: doctores y técnicos que compran. Es **otra página**, no una sección del aplicativo: nadie entra al aplicativo con una cuenta de cliente ni al revés. Reemplazará el Google Form; **todavía no está publicada** y no toca los catálogos que hoy están en internet.

## Por qué en este mismo proyecto

Comparte con el aplicativo el cliente de la API, los tipos del contrato, las revisiones automáticas y, en `src/shared/`, las preguntas de cada producto, los dientes y las guías de color, pero se construye aparte: `npm run build` deja el aplicativo en `dist/` y el catálogo en `dist-catalogo/`. Lo comprueba `npm run arquitectura`: el catálogo solo puede usar `src/shared/`, `src/services/api/` y `src/services/download.ts`, y el aplicativo no puede usar nada de `src/catalog/`.

| Dónde | Qué hay |
|---|---|
| `catalogo/` | La página: `index.html`, manifiesto e imágenes (logo y malla del manual de marca) |
| `src/catalog/domain/` | Reglas puras: formularios, y en `menus.ts` los textos y grupos de los tres catálogos |
| `src/catalog/services/` | Llamadas a `/api/portal/*` |
| `src/catalog/session/` | Quién está dentro |
| `src/catalog/pages/`, `components/` | Pantallas y sus piezas |
| `vite.catalogo.config.ts` | Construcción y puerto (5176) |

## Correrlo

`npm run dev:catalogo` y abrir `http://localhost:5176`. El backend debe estar encendido con esa dirección en `CORS_ORIGIN`. Los correos no se envían: quedan como páginas en la carpeta `outbox/` del backend; se abren con el navegador y el botón lleva al catálogo.

## Páginas

| Dirección | Qué hace |
|---|---|
| `#/` | Sin haber entrado, la guía para pacientes, **sin precios**. Al entrar, el catálogo de doctores o el de técnicos, con sus precios |
| `#/producto/<id>` | Lo mismo, con la ficha de ese producto abierta encima |
| `#/pacientes` | La guía para pacientes también para quien ya entró: es lo que un doctor les muestra a los suyos (`/<id>` abre una ficha) |
| `#/entrar` | Entrar. Con `/<id>` vuelve al producto que estaba mirando (igual en `#/crear-cuenta`) |
| `#/cuenta` | Los datos del cliente y cerrar sesión |
| `#/mis-pedidos` | Sus órdenes, las más recientes primero. Con `/<id>`, una por dentro |
| `#/carrito` | Lo que va a pedir. Se puede llenar sin haber entrado; para continuar hay que entrar |
| `#/pedido/paciente` · `/<procedimiento>` · `/archivos` · `/datos` · `/resumen` · `/enviado` | El paciente, las preguntas de cada procedimiento, los archivos o el modelo físico, la prioridad y el pago, el resumen con el total y, al enviar, el número de la orden |
| `#/crear-cuenta` | «¿Eres odontólogo?» y el formulario. Al odontólogo se le exige el ReTHUS |
| `#/olvide-mi-clave` | Pide el enlace. Responde lo mismo tenga cuenta o no |
| `#/nueva-clave/<código>` | Escribe la contraseña nueva |
| `#/confirmar/<código>` | Confirma el correo; si no ha entrado, primero entra |
| `#/datos` | Datos y cookies. **Texto provisional: falta el del abogado** |

## Decisiones

- **La sesión queda iniciada** 90 días y se renueva cada vez que entra, también con la página instalada en el celular. En el dispositivo no se guarda la contraseña: solo una cookie que el código no puede leer. Sin internet se avisa y **no** se le pide entrar otra vez.
- **Las direcciones van después de `#`**, así los códigos de los correos no llegan al servidor que entrega la página.
- **El precio no se esconde en la pantalla: no llega.** Quien no ha entrado recibe del servidor los productos sin precio; al entrar se piden de nuevo con los de su lista.
- **Es una copia de los catálogos publicados** (Sara, 28-dic-2026): mismos textos, colores, orden, tarjetas y ficha en ventana. La guía para pacientes lleva acentos azules y formas redondeadas; los otros dos, dorado. Lo único nuevo es entrar a la cuenta.
- **Los productos son los que Camila tiene prendidos** en Vantia, con la versión pública, de doctor o de técnico. La frase de la tarjeta también se edita allá.
- **Las tarjetas van niveladas**: nombre, estrellas, precio, texto y botón quedan a la misma altura en toda la fila (`subgrid`).
- **Las fotos no se cortan**: van completas sobre su propio fondo difuminado. Si son casi 4:3 llenan el recuadro.
- **El pedido**: carrito → paciente → preguntas de cada procedimiento → archivos → últimos datos → resumen → enviado. Entra a VANTIA como una
  orden con su número (`D001` o `T001`). Para enviarlo hay que haber confirmado el correo.
- **«Continuar» va siempre en orden** (`stepAfter`): el paciente, el procedimiento 1, el 2…, también por los ya respondidos. Solo si ya
  está todo listo, porque se vino a cambiar algo desde el resumen, vuelve al resumen.
- **Un pedido no entra dos veces**: lleva una clave (`requestKey`) que se conserva al reintentar y cambia si algo del pedido cambia.
- **Los archivos suben después de crear la orden**, uno por uno. Si alguno falla la orden ya entró: se puede subir otra vez ahí mismo.
- **Si un precio cambió** desde que se armó el pedido, no se envía: se muestra el nuevo y el cliente decide.
- **Los datos del paciente no se guardan en el aparato**: si se recarga la página hay que escribirlos otra vez. El nombre siempre es
  obligatorio, con la autorización; la identificación, solo si se pide escaneo al paciente.
- **Después de enviar no se cambia nada aquí**: la página dice a dónde escribirle a VANTIA. Si paga por transferencia muestra la
  llave y el código QR que Camila puso en Configuración › Papeles, y también van en el correo.
- **«Mis pedidos»** (`pages/my-orders/`, reglas en `domain/myOrders.ts`): todas las órdenes unidas a su ficha, también las del
  formulario. Muestra en qué va la orden y cada trabajo, lo que falta o por qué se canceló, los pagos, lo que debe con la llave y
  el QR, y la última factura en PDF. Hay que haber confirmado el correo.
- **Una cotización** se acepta o no desde el trabajo, por el valor que se ve; si VANTIA lo cambió, avisa y no responde. No
  aceptarla se confirma, porque ese trabajo no se hace; si ya se empezó, solo se puede aceptar.
- **El comprobante de pago** (`ReceiptBox`, `domain/receipts.ts`) no descuenta nada: queda en revisión hasta que Leidy o Camila
  anotan el abono, o dice por qué no sirvió.
- **La cuenta** es el ícono de la persona, arriba. Adentro están «Mis pedidos» y **«Mis pagos»** (`MyPaymentsPage`): lo que debe
  por orden, los comprobantes en revisión y los pagos que VANTIA le anotó, de todos sus pedidos.
- **Los archivos que faltaron** se suben desde la orden y suben apenas se eligen; de una cancelada ya no.
- **Lo que no se sabe no se inventa**: si solo el formulario dice que pagó una parte, no se muestra un saldo.
- **El carrito vive en el aparato** hasta enviarlo (`cart/`): lo elegido en `localStorage` y los archivos en la base de datos del
  navegador. Quien no ha entrado puede llenarlo y al entrar lo conserva; al cerrar la sesión, o si entra otra persona, se borra
  todo, porque el computador puede ser compartido.
- **El carrito lleva una muelita** (`CartIcon`), arriba. Después de agregar un producto se ve
  cuántos lleva, con − y +. **Cada uno es otro procedimiento**: puede ir en otro color o en otros dientes. El − quita primero uno
  sin responder.
- **Qué se pregunta lo decide el producto** (`questions`, que Camila cambia en su ficha) y `shared/questions.ts` dice qué
  preguntas son, qué falta y qué se cobra: por diente, o por cantidad en los servicios; la encía adicional, los apoyos y la toma de color se cobran
  aparte (los apoyos van del mismo material del trabajo, y si no hay de ese material, como en resina o feldespato, no se ofrecen), y cada procedimiento que pida la toma de color la suma. La nota del producto sale mientras se responde.
- **Mientras se llena el pedido no salen precios**: ya se vieron en el catálogo; la suma sale en el resumen.
- **Cada color lleva su muestra**, recortada de la imagen de su guía (`shared/shades.ts`): en el celular la guía completa es pequeña.
- **Son las preguntas del formulario de Google**, el de doctores y el de técnicos, revisados el 29-dic-2026. La encía adicional sale solo en las coronas y cobra la
  CAD/CAM por diente (el producto con las preguntas `GINGIVA`). La encía y los apoyos pueden «Esperar el diseño»: van «A cotizar»
  y no suman. Carillas e incrustaciones no preguntan apoyos; los provisionales vienen en cuatro colores.
- **Los servicios preguntan lo suyo**: un abutment Chroma va de uno o dos colores y cada color se cobra; si unos van de uno y otros de dos se
  piden juntos y llegan a la orden como dos trabajos (`splitByColors`); las caracterizaciones preguntan los dientes; la información del
  implante es digital o análoga, y con la análoga los aditamentos ofrecen la asistencia; la toma de color y la asistencia no
  llevan cantidad, avisan que se agenda la cita. Según eso cambia cómo puede llegar el caso (`caseMethods`): lo que se imprime
  y la información digital exigen STL; la análoga, el modelo físico. Para qué son los STL se pregunta solo en los trabajos en dientes.
- **Los STL son obligatorios** (Sara, 29-dic-2026): el pedido pasa al técnico apenas llega, así que no se dejan para después
  (`caseProblem`). Se dice si son para diseño o para fresado. Las otras opciones son el modelo físico o las dos cosas. Lo que no se fabrica desde un caso (servicios y anodizado) puede ir sin
  ninguno. Un archivo que falla al subir se intenta otra vez; si vuelve a fallar, la página pide subirlo antes de cerrarla.
- **Al terminar sale «Qué sigue»**: lo que hay que llevar o esperar (modelo físico, abutment, escaneo, color). El texto lo
  arma el servidor (`nextSteps`), porque es el mismo del correo.
- **La boca en 3D** (`components/odontogram/`) es el «Selector de dientes VANTIA». Se baja solo al elegir dientes (unos 1,7 MB con
  la librería). Los números y el campo escrito hacen lo mismo y quedan si no se alcanza a bajar o el navegador no puede con 3D. El modelo
  (`catalogo/public/modelos/boca-3d.glb`) es el original simplificado de 7,8 a 1,5 MB.
- **Colores propios**: `styles.css` lo común, `menu.css` los productos y `account.css` la cuenta. No usa los del aplicativo.
- El tipo y el ReTHUS solo se leen en la cuenta: los corrige Camila en la ficha del cliente.
