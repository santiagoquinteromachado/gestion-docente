# REPORT — Agente 05: QA e Integración (Sprint S6)

## Metadatos
- Estado: ✅ Completado
- Sprint: S6 — Módulo de Calificaciones por Periodos, Actividades Ponderadas, Configuración Académica y Exportación CSV

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/05-qa-integration.md` | modificado | Informe final de QA e integración del Sprint S6: resumen de integración de los agentes 01–04, salidas y conteos reales observados de los 4 comandos técnicos (`npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build`), barrido de cumplimiento S6 (seguridad, idempotencia SQL, defensa en profundidad y estética AulaClara), Checks Humanos y propuesta de Conventional Commit. |

## Resumen de integración (Agentes 01 a 04)
- **Agente 01 (`01-backend`)**: Creó la migración idempotente `supabase/calificaciones_migration.sql` (`configuracion_academica`, `actividades_evaluativas`, `calificaciones`, índices, RLS `auth.uid() = docente_id` y `GRANT` a `authenticated`), actualizó `src/shared/supabase/types.ts` y construyó el slice `src/features/calificaciones/` (`schemas/calificaciones.schema.ts`, `services/calculoNotas.ts`, `services/csvNotas.ts`, `repositories/calificaciones.repository.ts`, `services/calificaciones.service.ts`) con aritmética entera en centésimas para evitar errores de punto flotante, tope estricto de `100%` en servidor, `.eq('docente_id', docenteId)` en todas las consultas/mutaciones y exportación CSV segura reutilizando `generarCsvSeguro`.
- **Agente 02 (`02-frontend`)**: Añadió la configuración académica en `/cuenta` (`actions.ts`, `ConfiguracionAcademicaCard.tsx`, `page.tsx`, `CuentaDocenteView.tsx`) para elegir `3` o `4` periodos y nota mínima aprobatoria (`1.0–5.0`), integró el indicador compacto de desempeño en `TarjetaCargaAcademica.tsx` / `ConsolaDashboardClient.tsx` / `src/app/(dashboard)/page.tsx` sin romper la grilla pastel 2×2, e implementó las pestañas **Asistencia | Calificaciones** en `/clase/[asignacionId]` (`VistaSalonClase.tsx`, `SalonClaseBridge.tsx`, `page.tsx`, `actions.ts`) junto con `PlanillaCalificacionesView.tsx`, `ModalActividadEvaluativa.tsx` y `types.ts` en `src/features/calificaciones/components/` respetando modo claro exclusivo AulaClara, controles táctiles y `0` cambios en `BottomNav.tsx`.
- **Agente 03 (`03-security`)**: Auditó `supabase/calificaciones_migration.sql`, `src/features/calificaciones/`, Server Actions en `/cuenta` y `/clase/[asignacionId]`, aislamiento de UI `'use client'` sin imports de Supabase, defensa en profundidad (`auth.getUser()` + `.eq('docente_id', docenteId)` + pertenencia de estudiante al `grupo_id` activo + tope `100%`), protección anti CSV-Injection y saneamiento `toSafeUserMessage`. Cerró `.agent/reports/03-security.md` con **`0` hallazgos ALTA, `0` MEDIA y `0` BAJA**.
- **Agente 04 (`04-testing`)**: Añadió `3` nuevas suites S6 (`calculoNotas.test.ts` con `9` tests, `calificaciones.service.test.ts` con `12` tests y `csvNotas.test.ts` con `3` tests — `24` pruebas nuevas sin `: any` ni `as any`), manteniendo intactas las `20` suites previas (`198` tests) de S1–S5 para un total de `23` archivos y `222` tests en verde.

## Comandos ejecutados (Suite de verificación técnica)
| Comando | Resultado | Evidencia observada |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin salida ni errores de TypeScript (`strict: true`). |
| `npm run lint` | ✅ | Exit code `0`. `> gestion-docente@0.1.0 lint` / `> eslint`, `0` errores (`4` warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`; `0` errores y `0` warnings en `src/`). |
| `npx vitest run` | ✅ | Exit code `0`. `Test Files  23 passed (23)`, `Tests  222 passed (222)` en `36.62s` (`0` fallos, `0` omitidas). |
| `npm run build` | ✅ | Exit code `0` (ejecutado con `BypassSandbox: false`). Next.js `16.5.0 (Turbopack)` compilado en `10.1s`, TypeScript en `11.5s`, `11/11` páginas/rutas generadas en `697ms`. |

### Salidas reales relevantes

#### `npx tsc --noEmit`
```text
Command exited with code 0.
No output from the command.
```

#### `npm run lint`
```text
> gestion-docente@0.1.0 lint
> eslint


C:\proyectos\gestion-docente\.github\modernize\.runtime\agent-hooks\guardModernizeDelegation.mjs
    1:8   warning  'crypto' is defined but never used               @typescript-eslint/no-unused-vars
  214:10  warning  'serializedToolInput' is defined but never used  @typescript-eslint/no-unused-vars
  225:44  warning  'toolInput' is defined but never used            @typescript-eslint/no-unused-vars
  426:43  warning  'payload' is defined but never used              @typescript-eslint/no-unused-vars

✖ 4 problems (0 errors, 4 warnings)
```

#### `npx vitest run`
```text
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.

 RUN  v5.1.2 C:/proyectos/gestion-docente

 ✓ src/features/auditoria/services/auditoria.service.test.ts (8 tests) 108ms
 ✓ src/shared/ai/geminiClient.test.ts (7 tests) 97ms
 ✓ src/features/calificaciones/services/calificaciones.service.test.ts (12 tests) 106ms
 ✓ src/shared/supabase/offlineQueue.s2.test.ts (4 tests) 84ms
 ✓ src/features/planeacion/services/guiasStorage.test.ts (10 tests) 83ms
 ✓ src/features/asistencia/services/asistencia.service.test.ts (11 tests) 49ms
 ✓ src/shared/utils/fechaAula.test.ts (8 tests) 85ms
 ✓ src/features/planeacion/services/planeacion.service.test.ts (15 tests) 69ms
 ✓ src/features/planeacion/services/planeacion-ia.test.ts (5 tests) 47ms
 ✓ src/features/observador/services/observador-bandeja.test.ts (12 tests) 42ms
 ✓ src/features/carga-academica/schemas/carga-academica.schemas.test.ts (37 tests) 44ms
 ✓ src/features/observador/services/observador-ia.test.ts (3 tests) 95ms
 ✓ src/features/observador/services/observador.service.test.ts (5 tests) 46ms
 ✓ src/features/carga-academica/services/parseEstudiantesPegados.test.ts (8 tests) 39ms
 ✓ src/shared/ai/sanitizarPiiEstudiante.test.ts (6 tests) 36ms
 ✓ src/shared/supabase/offlineQueue.s3.test.ts (8 tests) 35ms
 ✓ src/shared/supabase/offlineQueue.test.ts (8 tests) 35ms
 ✓ src/features/observador/schemas/observacion.schema.test.ts (11 tests) 32ms
 ✓ src/features/auth/schemas/login.schema.test.ts (12 tests) 27ms
 ✓ src/features/auditoria/services/csvExport.test.ts (8 tests) 37ms
 ✓ src/features/calificaciones/services/calculoNotas.test.ts (9 tests) 18ms
 ✓ src/shared/errors/DomainError.test.ts (12 tests) 16ms
 ✓ src/features/calificaciones/services/csvNotas.test.ts (3 tests) 13ms

 Test Files  23 passed (23)
      Tests  222 passed (222)
   Start at  17:43:12
   Duration  36.62s (import 87%, tests 6%, transform 4%, worker 3%)
```

#### `npm run build`
```text
> gestion-docente@0.1.0 build
> next build

▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 167ms

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.

  To migrate automatically, run:
  npx @next/codemod@canary middleware-to-proxy .

  Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
  Creating an optimized production build ...
✓ Compiled successfully in 10.1s
  Running TypeScript ...
  Finished TypeScript in 11.5s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/11) ...
  Generating static pages using 1 worker (2/11) 
  Generating static pages using 1 worker (5/11) 
  Generating static pages using 1 worker (8/11) 
✓ Generating static pages using 1 worker (11/11) in 697ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ○ /_not-found
├ ƒ /api/planeacion/guias
├ ƒ /auditoria
├ ƒ /clase/[asignacionId]
├ ƒ /cuenta
├ ƒ /gestion
├ ○ /login
├ ƒ /pendientes
└ ƒ /planeacion


ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

## Verificación de seguridad, idempotencia SQL, defensa en profundidad y estética AulaClara (Barrido S6)
| Regla verificada | Método / Alcance | Resultado |
|---|---|---|
| Patrones prohibidos en producción (`SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`, `: any`, `as any`) | `Select-String` en `src/` excluyendo `*.test.ts` | ✅ `MATCHES: 0` |
| Aislamiento UI sin imports de Supabase (`@/shared/supabase`, `@supabase/`, `supabase.auth`, `createClient`) en componentes `'use client'` S6 | `Select-String` sobre `ConfiguracionAcademicaCard.tsx`, `src/features/calificaciones/components/*` (`ModalActividadEvaluativa.tsx`, `PlanillaCalificacionesView.tsx`, `types.ts`), `SalonClaseBridge.tsx`, `VistaSalonClase.tsx`, `ConsolaDashboardClient.tsx` y `TarjetaCargaAcademica.tsx` | ✅ `UI_SUPABASE_MATCHES: 0` |
| Migración SQL idempotente (`supabase/calificaciones_migration.sql`) | Lectura directa del script SQL | ✅ Usa `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`, `CREATE TABLE IF NOT EXISTS` (`configuracion_academica`, `actividades_evaluativas`, `calificaciones`), `CREATE INDEX IF NOT EXISTS` (3 índices), `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `DROP POLICY IF EXISTS` + `CREATE POLICY ... FOR ALL TO authenticated USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id)` y `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated`. |
| Defensa en profundidad e integridad de dominio | Revisión de `calificaciones.repository.ts`, `calificaciones.service.ts`, `actions.ts` y `.agent/reports/03-security.md` | ✅ Validación `auth.getUser()` en servicios y Server Actions, filtro `.eq('docente_id', docenteId)` en todas las consultas/mutaciones, validación de pertenencia de estudiante al `grupo_id` activo, tope `100%` con aritmética entera y saneamiento de errores con `toSafeUserMessage`. |
| Estética AulaClara y navegación móvil (`BottomNav.tsx`) | Lectura directa de `src/shared/ui/BottomNav.tsx` y barrido de clases `dark:` | ✅ Modo claro exclusivo (`0` clases `dark:` / `--color-dark-`), `BottomNav.tsx` intacto con exactamente `4` destinos (`/`, `/planeacion`, `/gestion`, `/cuenta` en `grid-cols-4`). |
| Integridad de archivos protegidos y estructura Vertical Slice | `git status --short -- src/shared/ui/BottomNav.tsx next.config.ts package.json supabase/schema.sql supabase/storage_policies.sql`, `Test-Path` de `26` archivos clave S6 y verificación de carpetas raíz prohibidas | ✅ `PROTECTED_CLEAN: 0 changes`, `S6_FILES_CHECKED: 26, MISSING: 0`, `ROOT_FORBIDDEN: 0`. |
| Cierre de auditoría de seguridad | Lectura directa de `.agent/reports/03-security.md` | ✅ `0` hallazgos ALTA, `0` MEDIA, `0` BAJA. |

## Blockers / Hallazgos
- **Ningún blocker para el cierre del Sprint S6.**
- Advertencias informativas no bloqueantes heredadas de la configuración base del repositorio:
  1. `npm run build` muestra la advertencia de Next.js `16.5.0` sobre la convención `middleware` frente a `proxy`.
  2. `npx vitest run` muestra la advertencia de Vite sobre sintaxis ESM en `vitest.config.ts` (`configLoader: 'native'`).
  3. `npm run lint` reporta `4` warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` (`0` errores y `0` warnings en `src/`).

## Checks Humanos (Validación manual del usuario para cerrar S6)
- [ ] **Ejecución idempotente de `supabase/calificaciones_migration.sql` en Supabase Cloud:** Abrir el SQL Editor de Supabase Cloud, ejecutar `supabase/calificaciones_migration.sql` dos veces seguidas para comprobar idempotencia sin errores y verificar la creación de `configuracion_academica`, `actividades_evaluativas` y `calificaciones` con RLS, políticas e índices activos.
- [ ] **Configuración académica (`3` / `4` periodos) en `/cuenta`:** Ingresar a `/cuenta`, alternar entre `3` y `4` periodos y ajustar la nota mínima aprobatoria (`1.0–5.0`), pulsar `"Guardar configuración"`, recargar la página y confirmar que la configuración persiste en BD y se refleja en el selector de periodos del salón.
- [ ] **Creación, edición, eliminación y tope `100%` de actividades evaluativas:** En `/clase/[asignacionId]` → pestaña **Calificaciones**, crear actividades hasta completar exactamente `100%` en la barra de progreso, intentar crear o editar otra actividad superando el `100%` para comprobar el bloqueo claro, y validar la edición y eliminación (con confirmación en línea) de una actividad.
- [ ] **Registro de notas `1.0–5.0` en escritorio y móvil + indicador en `/`:** Capturar y guardar notas (`1.0–5.0`, 1 decimal) tanto en la tabla de escritorio como en las tarjetas/chips de vista móvil (`< 768px`), verificar el recálculo de definitiva acumulada y promedio proyectado, el badge verde (`Aprobado`) / rojo (`En riesgo`) y la actualización del indicador compacto (`P{n} · Prom. X.X` o `P{n} · N act.`) en `/`.
- [ ] **Exportación CSV de calificaciones en Excel Windows:** Exportar la planilla del periodo a `.csv` y abrirla en Microsoft Excel en Windows comprobando tildes/eñes intactas (`\uFEFF` UTF-8 BOM), separación de columnas/decimales y neutralización anti-fórmulas en nombres con prefijos `=`, `+`, `-`, `@`.
- [ ] **Cierre manual de Git:** Revisar `git status` y `git diff`, y ejecutar manualmente el commit de cierre del Sprint S6.

## Próximo paso
Revisar manualmente los cambios en el repositorio y ejecutar el commit propuesto en formato Conventional Commits:

```bash
git status
git diff
git add .
git commit -m "feat(s6): modulo de calificaciones por periodos, actividades ponderadas y exportacion csv"
```
