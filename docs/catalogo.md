# Catálogo de pedidos (clientes)

Página de los clientes: doctores y técnicos que compran. Es **otra página**, no una sección del aplicativo: nadie entra al aplicativo con una cuenta de cliente ni al revés. Reemplazará el Google Form; **todavía no está publicada** y no toca los catálogos que hoy están en internet.

## Por qué en este mismo proyecto

Comparte con el aplicativo el cliente de la API, los tipos del contrato y las revisiones automáticas, pero se construye aparte: `npm run build` deja el aplicativo en `dist/` y el catálogo en `dist-catalogo/`. Lo comprueba `npm run arquitectura`: el catálogo solo puede usar `src/services/api/` y el aplicativo no puede usar nada de `src/catalog/`.

| Dónde | Qué hay |
|---|---|
| `catalogo/` | La página: `index.html`, manifiesto e imágenes (logo y malla del manual de marca) |
| `src/catalog/domain/` | Reglas puras de los formularios |
| `src/catalog/services/` | Llamadas a `/api/portal/*` |
| `src/catalog/session/` | Quién está dentro |
| `src/catalog/pages/`, `components/` | Pantallas y sus piezas |
| `vite.catalogo.config.ts` | Construcción y puerto (5176) |

## Correrlo

`npm run dev:catalogo` y abrir `http://localhost:5176`. El backend debe estar encendido con esa dirección en `CORS_ORIGIN`. Los correos no se envían: quedan como páginas en la carpeta `outbox/` del backend; se abren con el navegador y el botón lleva al catálogo.

## Páginas

| Dirección | Qué hace |
|---|---|
| `#/` | Los productos, con buscador y categorías. Sin haber entrado, **sin precios** |
| `#/producto/<id>` | La ficha de un producto |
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
- **Los productos son los que Camila tiene prendidos** en Vantia. Quien no ha entrado ve los textos de doctor o, si no hay, los de técnico; el catálogo de los pacientes sigue aparte.
- **Colores propios** (`src/catalog/styles.css`), los de la página de acceso de VANTIA; no usa los del aplicativo.
- El tipo y el ReTHUS solo se leen en la cuenta: los corrige Camila en la ficha del cliente.
