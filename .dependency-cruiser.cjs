/** Reglas de arquitectura del frontend. Ver docs/arquitectura.md */
module.exports = {
  forbidden: [
    {
      name: 'dominio-puro',
      comment: 'domain/ son reglas de negocio puras: sin React ni capas de UI, estado o servicios.',
      severity: 'error',
      from: { path: '^src/domain/', pathNot: '\\.spec\\.ts$' },
      to: { path: '^src/(pages|components|layout|store|services|data)/' },
    },
    {
      name: 'dominio-sin-react',
      severity: 'error',
      from: { path: '^src/domain/', pathNot: '\\.spec\\.ts$' },
      to: { path: '^node_modules/(react|react-dom|recharts|lucide-react)/' },
    },
    {
      name: 'modelos-sin-dependencias',
      comment: 'models/ solo define tipos: no depende de otras capas.',
      severity: 'error',
      from: { path: '^src/models/' },
      to: { path: '^src/(pages|components|layout|store|services|data|domain)/' },
    },
    {
      name: 'nadie-importa-paginas',
      comment: 'Las páginas son hojas del árbol: solo las importa App.tsx.',
      severity: 'error',
      from: { path: '^src/', pathNot: ['^src/pages/', '^src/App\\.tsx$'] },
      to: { path: '^src/pages/' },
    },
    {
      name: 'componentes-sin-paginas-ni-layout',
      severity: 'error',
      from: { path: '^src/components/' },
      to: { path: '^src/(pages|layout)/' },
    },
    {
      name: 'catalogo-aparte',
      comment: 'El catálogo de los clientes es otra página: del aplicativo solo comparte el cliente de la API, cómo se guarda un archivo y lo de shared/.',
      severity: 'error',
      from: { path: '^src/catalog/' },
      to: { path: '^src/', pathNot: ['^src/catalog/', '^src/shared/', '^src/services/(api/(client|connect|errors)|download)\\.ts$'] },
    },
    {
      name: 'compartido-puro',
      comment: 'shared/ son reglas que usan el catálogo y el aplicativo: no depende de ninguno.',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^(src/(?!shared/)|node_modules/(react|react-dom)/)', pathNot: '^node_modules/(vitest|@vitest)/' },
    },
    {
      name: 'aplicativo-sin-catalogo',
      comment: 'El aplicativo de los trabajadores no usa nada del catálogo.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/catalog/' },
      to: { path: '^src/catalog/' },
    },
    {
      name: 'sin-circulares',
      severity: 'warn',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: { path: '\\.spec\\.ts$|^src/test/' },
  },
}
