// Genera src/services/api/schema.d.ts desde el OpenAPI del backend.
// Por defecto lo lee de la rama dev del repo del backend; con API_SPEC se usa otro archivo o URL
// (p. ej. API_SPEC=../Control_Fresado_B/docs/openapi.json para trabajar contra una rama local).
import { execFileSync } from 'node:child_process'

const spec = process.env.API_SPEC ?? 'https://raw.githubusercontent.com/Sarasaenz12/Control_Fresado_B/dev/docs/openapi.json'
const out = 'src/services/api/schema.d.ts'
execFileSync('npx', ['openapi-typescript', spec, '-o', out], { stdio: 'inherit', shell: process.platform === 'win32' })
console.log(`Tipos generados en ${out} desde ${spec}`)
