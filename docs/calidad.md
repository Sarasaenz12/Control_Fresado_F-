# Calidad: qué revisa el CI y cómo activar SonarQube Cloud

Todo PR debe pasar dos checks de GitHub Actions: **`verificar`** y **`seguridad`**. Localmente, `npm run verificar` corre lo mismo que `verificar` (salvo SonarQube).

| Check | Paso | Falla si… |
|---|---|---|
| `verificar` | `lint` (oxlint) | hay errores (las advertencias no bloquean; ver issue de deuda) |
| | `format:check` (Prettier) | hay código sin formatear (`npm run format`) |
| | `typecheck` (`tsc -b`) | hay errores de tipos |
| | `arquitectura` (dependency-cruiser) | se rompe una regla de capas (ver `arquitectura.md`) |
| | `build` (Vite) | no compila |
| | `test:cov` (Vitest) | falla una prueba o la cobertura de `src/domain` baja del mínimo (80 % líneas/funciones, 70 % ramas) |
| | SonarQube Cloud | la puerta de calidad no pasa |
| `seguridad` | `npm audit` (producción) | hay vulnerabilidades **críticas** (las altas se avisan; ver nota) |
| | gitleaks | se subió un secreto o credencial |

`npm audit --omit=dev` bloquea las vulnerabilidades **altas y críticas** de producción. Las hojas de cálculo se leen con `read-excel-file` y se escriben con `write-excel-file` (`src/services/spreadsheet.ts`); `xlsx` (SheetJS) se eliminó por dos vulnerabilidades altas sin parche. Solo se admite `.xlsx` (no el `.xls` antiguo); queda una advertencia moderada de `minimatch` dentro de `write-excel-file`, sin patrones de usuario.

Dependabot abre PRs semanales de dependencias y de acciones, e ignora los saltos de versión mayor de React, Vite, Tailwind, TypeScript, Vitest y Recharts (se migran a mano).

## Activar SonarQube Cloud para este repositorio (una vez, lo hace Sara)

1. En <https://sonarcloud.io>: importar el repo `Control_Fresado_F-` en la misma organización del backend y desactivar *Automatic Analysis* (Administration → Analysis Method).
2. Sin secreto: en SonarQube Cloud activa *Secretless analysis for GitHub Actions* (organización) y desactiva *Automatic Analysis* del proyecto (*Administration → Analysis method*). El CI usa `sonarqube-auth-action` con OIDC; no hay `SONAR_TOKEN` que crear ni rotar.
3. Verificar que `sonar.organization` y `sonar.projectKey` de `sonar-project.properties` coinciden con los de Sonar.

El análisis no corre en PR de forks ni de Dependabot (GitHub no les da `id-token`).

## Hacer el CI obligatorio

*Settings → Branches* (regla para `main`): exigir PR y los checks **`verificar`** y **`seguridad`**. En repos privados requiere plan de pago de GitHub.

## Subir el listón

Hoy la cobertura mide solo `src/domain` (≈99 %). Cuando entren pruebas de componentes, amplía `coverage.include` en `vitest.config.ts` y quita carpetas de `sonar.coverage.exclusions`.

## Pruebas de pantallas

- Las pruebas de dominio y servicios (`*.spec.ts`) corren en node; las de pantallas (`*.spec.tsx`) corren en `jsdom` con Testing Library y `user-event`.
- `src/test/render.tsx` dibuja una pantalla dentro del almacén real con la semilla de datos ficticios; el almacenamiento se simula con `vi.mock('../services/storage', …)` (ver cualquier `.spec.tsx`). Nunca datos reales.
- Cubiertos hoy: verificación de un fresado (`VerifyFlow`), ingreso con factura y entrega de discos (`components/inventory/`).
- **Cobertura por zona** (`vitest.config.ts`): dominio y servicios ≥ 80 %; pantallas y componentes con un piso más bajo que sube a medida que se prueban más flujos. En Sonar, solo se excluyen de la cobertura los archivos que aún no tienen pruebas.
