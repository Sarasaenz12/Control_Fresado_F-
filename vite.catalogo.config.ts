// Catálogo de pedidos de los clientes: otra página, con su propia salida, construida desde el mismo proyecto que el
// aplicativo para compartir el cliente de la API y las revisiones. Ver docs/catalogo.md
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'catalogo',
  envDir: '..',
  plugins: [react()],
  server: { port: 5176, fs: { allow: ['..'] } },
  build: { outDir: '../dist-catalogo', emptyOutDir: true },
})
