// Catálogo de pedidos de los clientes: otra página, con su propia salida, construida desde el mismo proyecto que el
// aplicativo para compartir el cliente de la API y las revisiones. Ver docs/catalogo.md
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'catalogo',
  envDir: '..',
  // Aparte de la del aplicativo: si la comparten, encender una página le daña los archivos a la otra.
  cacheDir: '../node_modules/.vite-catalogo',
  plugins: [react()],
  server: { port: 5176, fs: { allow: ['..'] } },
  build: { outDir: '../dist-catalogo', emptyOutDir: true },
})
