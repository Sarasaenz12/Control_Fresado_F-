# Catálogo de pedidos (clientes)

Página de los clientes: doctores y técnicos que compran. Es **otra página**, no una sección del aplicativo: nadie entra al aplicativo con una cuenta de cliente ni al revés. Reemplazará el Google Form; **todavía no está publicada** y no toca los catálogos que hoy están en internet.

## Por qué en este mismo proyecto

Comparte con el aplicativo el cliente de la API, los tipos del contrato y las revisiones automáticas, pero se construye aparte: `npm run build` deja el aplicativo en `dist/` y el catálogo en `dist-catalogo/`. Lo comprueba `npm run arquitectura`: el catálogo solo puede usar `src/services/api/` y el aplicativo no puede usar nada de `src/catalog/`.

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
- **Las fotos no se cortan**: van completas sobre su propio fondo difuminado. Si son casi 4:3 llenan el recuadro.
- **«Crea tu orden aquí» abre todavía el Google Form**; cambia cuando el pedido se haga en esta página.
- **Colores propios**: `styles.css` lo común, `menu.css` los productos y `account.css` la cuenta. No usa los del aplicativo.
- El tipo y el ReTHUS solo se leen en la cuenta: los corrige Camila en la ficha del cliente.
