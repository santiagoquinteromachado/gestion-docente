# REPORT — Agente 05: QA e Integración (Sprint S5)

## Metadatos
- Estado: ✅ Completado
- Sprint: S5 — Asistente IA con Gemini (Human-in-the-Loop y protección PII de menores) en `/planeacion` y `/pendientes`, más ajuste de tope a `4 MB` en guías privadas

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/05-qa-integration.md` | modificado | Informe final de QA e integración del Sprint S5: resumen de integración de los agentes 01–04, salidas y conteos reales observados de los 4 comandos técnicos, barrido de cumplimiento S5 (seguridad, PII de menores, Human-in-the-Loop, tope Vercel `4 MB`, estética AulaClara), Checks Humanos y propuesta de Conventional Commit. |

## Resumen de integración (Agentes 01 a 04)
- **Agente 01 (`01-backend`)**: Creó el módulo compartido de IA en `src/shared/ai/` sin dependencias externas nuevas (`sanitizarPiiEstudiante.ts` y `geminiClient.ts` solo servidor con guarda `typeof window !== 'undefined'`, `fetch` nativo, header `x-goog-api-key`, `AbortSignal.timeout(15000)`, validación Zod y mapeo a `DomainError`). Actualizó `src/features/planeacion/` (`planeacion.schema.ts`, `guiasStorage.ts`, `planeacion.service.ts`) con `MAX_TAMANO_GUIA_BYTES = 4 * 1024 * 1024` (`4 MB`), campo opcional `justificacion_ia` (máx. 2500 caracteres) y `generarJustificacionIa` con `.eq('docente_id', docenteId)` sin persistir automáticamente. Amplió `src/features/observador/` (`observacion.schema.ts`, `observador.repository.ts`, `observador.service.ts`) con `SugerirDetalleFormalIaSchema`, `findByIdConContexto` y `sugerirDetalleFormalConIa` aplicando `sanitizarPiiEstudiante` antes de consultar a Gemini y respetando Human-in-the-Loop estricto.
- **Agente 02 (`02-frontend`)**: Ajustó el mensaje de rechazo a `4 MB` en `src/app/api/planeacion/guias/route.ts` y `TarjetaPlaneacion.tsx`; creó `src/shared/ui/useEstadoConexion.ts` (hook `'use client'` SSR-safe sin imports de Supabase) y añadió el icono `'sparkles'` en `src/shared/ui/AulaIcons.tsx`. Conectó las Server Actions `generarJustificacionIaAction` (`src/app/(dashboard)/planeacion/actions.ts`, `PlaneacionBridge.tsx`, `page.tsx`) y `sugerirDetalleFormalIaAction` (`src/app/(dashboard)/pendientes/actions.ts`, `page.tsx`), ambas protegidas con `safeParse`, `supabase.auth.getUser()` y `toSafeUserMessage`. Integró los asistentes opcionales en `FormularioPlaneacionModal.tsx` y `BandejaRevisionPcView.tsx` con deshabilitación offline, ergonomía táctil (`min-h-12` / `min-h-[44px]`), modo claro exclusivo AulaClara y flujo Human-in-the-Loop sin guardado automático.
- **Agente 03 (`03-security`)**: Auditó confidencialidad de `GEMINI_API_KEY`, aislamiento servidor, redacción PII de menores en `observador`, flujo Human-in-the-Loop, defensa en profundidad (`auth.getUser()` + `.eq('docente_id', docenteId)`), consistencia del tope `4 MB` e integridad de `supabase/schema.sql`, `supabase/storage_policies.sql`, `next.config.ts` y `package.json`. Cerró `.agent/reports/03-security.md` con **`0` hallazgos de severidad ALTA, `0` MEDIA y `0` BAJA**.
- **Agente 04 (`04-testing`)**: Actualizó `src/features/planeacion/services/guiasStorage.test.ts` al límite de `4 MB` (`4 * 1024 * 1024`) manteniendo sus `10` pruebas y añadió `4` nuevas suites S5 sin llamadas reales a red (`sanitizarPiiEstudiante.test.ts`: `6` tests; `geminiClient.test.ts`: `7` tests; `planeacion-ia.test.ts`: `5` tests; `observador-ia.test.ts`: `3` tests), sumando `21` pruebas nuevas sobre las `177` previas para un total de `20` archivos y `198` tests en verde.

## Comandos ejecutados (Suite de verificación técnica)
| Comando | Resultado | Evidencia observada |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0` (`EXIT:0`). `0` errores de TypeScript en modo estricto. |
| `npm run lint` | ✅ | Exit code `0` (`EXIT:0`). `> gestion-docente@0.1.0 lint` / `> eslint`, `0` errores ni advertencias. |
| `npx vitest run` | ✅ | Exit code `0` (`EXIT:0`). `Test Files  20 passed (20)`, `Tests  198 passed (198)` en `27.47s` (`0` fallos, `0` omitidas). |
| `npm run build` | ✅ | Exit code `0` (`EXIT:0`, ejecutado con `BypassSandbox: false`). Next.js `16.5.0 (Turbopack)` compilado en `10.3s`, TypeScript en `10.6s`, `11/11` páginas/rutas generadas en `565ms`. |

### Salidas reales relevantes

#### `npx tsc --noEmit`
```text
EXIT:0
```

#### `npm run lint`
```text
> gestion-docente@0.1.0 lint
> eslint

EXIT:0
```

#### `npx vitest run`
```text
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.

 RUN  v5.1.2 C:/proyectos/gestion-docente

 ✓ src/features/planeacion/services/planeacion.service.test.ts (15 tests) 54ms
 ✓ src/features/auditoria/services/auditoria.service.test.ts (8 tests) 91ms
 ✓ src/shared/supabase/offlineQueue.s2.test.ts (4 tests) 107ms
 ✓ src/shared/ai/geminiClient.test.ts (7 tests) 86ms
 ✓ src/features/planeacion/services/guiasStorage.test.ts (10 tests) 69ms
 ✓ src/shared/utils/fechaAula.test.ts (8 tests) 54ms
 ✓ src/features/carga-academica/schemas/carga-academica.schemas.test.ts (37 tests) 49ms
 ✓ src/features/asistencia/services/asistencia.service.test.ts (11 tests) 45ms
 ✓ src/features/observador/services/observador-ia.test.ts (3 tests) 31ms
 ✓ src/features/observador/services/observador-bandeja.test.ts (12 tests) 35ms
 ✓ src/features/planeacion/services/planeacion-ia.test.ts (5 tests) 36ms
 ✓ src/features/observador/services/observador.service.test.ts (5 tests) 33ms
 ✓ src/features/observador/schemas/observacion.schema.test.ts (11 tests) 27ms
 ✓ src/features/carga-academica/services/parseEstudiantesPegados.test.ts (8 tests) 28ms
 ✓ src/shared/supabase/offlineQueue.test.ts (8 tests) 31ms
 ✓ src/shared/ai/sanitizarPiiEstudiante.test.ts (6 tests) 48ms
 ✓ src/shared/supabase/offlineQueue.s3.test.ts (8 tests) 27ms
 ✓ src/features/auth/schemas/login.schema.test.ts (12 tests) 26ms
 ✓ src/features/auditoria/services/csvExport.test.ts (8 tests) 19ms
 ✓ src/shared/errors/DomainError.test.ts (12 tests) 14ms

 Test Files  20 passed (20)
      Tests  198 passed (198)
   Start at  12:06:39
   Duration  27.47s (import 87%, tests 6%, transform 4%, worker 3%)

     Import  50 modules were evaluated 71 times · 12.65s total, 87% of tracked time
             ~3.74s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation

EXIT:0
```

#### `npm run build`
```text
> gestion-docente@0.1.0 build
> next build

▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 157ms

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.

  To migrate automatically, run:
  npx @next/codemod@canary middleware-to-proxy .

  Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
  Creating an optimized production build ...
✓ Compiled successfully in 10.3s
  Running TypeScript ...
  Finished TypeScript in 10.6s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (0/11) ...
  Generating static pages using 1 worker (2/11) 
  Generating static pages using 1 worker (5/11) 
  Generating static pages using 1 worker (8/11) 
✓ Generating static pages using 1 worker (11/11) in 565ms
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

EXIT:0
```

## Verificación de seguridad, PII de menores, Human-in-the-Loop, tope `4 MB` y estética AulaClara (Barrido S5)
| Regla verificada | Método / Alcance | Resultado |
|---|---|---|
| Ubicación exclusiva de `GEMINI_API_KEY` | `Select-String -Pattern "GEMINI_API_KEY"` en `src/` excluyendo `*.test.ts` (en `geminiClient.test.ts` hay 6 referencias de mock/limpieza en pruebas) | ✅ Única coincidencia en producción: `src/shared/ai/geminiClient.ts:68` |
| Patrones prohibidos en producción (`NEXT_PUBLIC_GEMINI`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`, `'5 MB'` / `5\s*MB`) | `Select-String` en `src/` excluyendo `*.test.ts` | ✅ `0` coincidencias en producción |
| Aislamiento UI sin Supabase (`@/shared/supabase` o `@supabase/`) en componentes `'use client'` S5 | `Select-String` sobre `src/shared/ui/useEstadoConexion.ts`, `src/features/planeacion/components/*`, `src/features/observador/components/*` y `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` filtrados por `'use client'` | ✅ `0` imports de Supabase |
| Aislamiento de `geminiClient` en componentes `'use client'` | `Select-String -Pattern "geminiClient"` sobre todos los archivos `'use client'` en `src/` | ✅ `0` imports de `geminiClient` |
| Privacidad PII de menores y Human-in-the-Loop estricto | Auditoría + suites `sanitizarPiiEstudiante.test.ts`, `observador-ia.test.ts`, `planeacion-ia.test.ts` y revisión de `.agent/reports/03-security.md` | ✅ `sanitizarPiiEstudiante` redacta correos, documentos, teléfonos y nombres/alias manteniendo fechas `YYYY-MM-DD`; ni `generarJustificacionIa` ni `sugerirDetalleFormalConIa` escriben en BD ni marcan `revisada_en_pc = true` |
| Consistencia del tope Vercel `4 MB` | Verificación en `planeacion.schema.ts`, `guiasStorage.ts`, `planeacion.service.ts`, `api/planeacion/guias/route.ts`, `TarjetaPlaneacion.tsx` y `guiasStorage.test.ts` | ✅ `4 * 1024 * 1024` (`4 MB`) consistente; `0` menciones a `5 MB` en producción |
| Integridad de archivos protegidos y estructura Vertical Slice | `git status --short -- supabase/schema.sql supabase/storage_policies.sql next.config.ts package.json`, `Test-Path` de `27` archivos clave S5 y verificación de carpetas raíz prohibidas (`app/`, `components/`, `hooks/`, `services/`, `types/`) | ✅ `0` cambios en archivos protegidos, `27/27` archivos S5 presentes (`MISSING_COUNT: 0`), `0` carpetas raíz prohibidas |
| Cierre de auditoría de seguridad | Lectura directa de `.agent/reports/03-security.md` | ✅ `0` hallazgos ALTA, `0` MEDIA, `0` BAJA |

## Blockers / Hallazgos
- **Ningún blocker para el cierre del Sprint S5.**
- Advertencias informativas no bloqueantes heredadas de la configuración base del repositorio:
  1. `npm run build` muestra la advertencia de Next.js 16.5.0 sobre la convención `middleware` frente a `proxy`.
  2. `npx vitest run` muestra la advertencia de Vite sobre sintaxis ESM en `vitest.config.ts` (`configLoader: 'native'`).

## Checks Humanos (Validación manual del usuario para cerrar S5)
- [ ] **Configuración de `GEMINI_API_KEY` en `.env.local` y Vercel:** Agregar `GEMINI_API_KEY` como variable de servidor (sin prefijo `NEXT_PUBLIC_`) en `.env.local` y en Project Settings → Environment Variables de Vercel, y reiniciar el servidor de desarrollo o desplegar.
- [ ] **Asistente IA y persistencia de `justificacion_ia` en `/planeacion`:** Abrir el modal de planeación, ingresar un tema (`>= 3` caracteres), pulsar `"Generar justificación con IA"`, confirmar que rellena únicamente el `textarea` editable sin guardar ni cerrar el modal, editar manualmente el texto, guardar la planeación y verificar que `justificacion_ia` se visualiza en `TarjetaPlaneacion` y persiste tras recargar la página.
- [ ] **Rechazo del nuevo tope Vercel `4 MB` en `/planeacion`:** Intentar subir una guía PDF o imagen de tamaño `> 4 MB` (ej. `4.5 MB`) y confirmar rechazo limpio en UI/API indicando el límite de `4 MB` (previniendo `413 Content Too Large` en Vercel), así como subida exitosa de un archivo `<= 4 MB`.
- [ ] **Asistente IA con Human-in-the-Loop y privacidad PII en `/pendientes`:** Seleccionar una observación con nombre propio del estudiante, teléfono o correo de prueba en `nota_rapida`, pulsar `"Mejorar redacción con IA"`, confirmar que la sugerencia redactada no expone datos personales del menor, que aparece el aviso de revisión docente obligatoria y que la observación **no** se guarda automáticamente (`revisada_en_pc` permanece `false`) hasta editar y confirmar manualmente.
- [ ] **Comportamiento en modo offline (DevTools → Network → Offline):** Verificar que `useEstadoConexion` deshabilita los botones `"Generar justificación con IA"` (`/planeacion`) y `"Mejorar redacción con IA"` (`/pendientes`) con aviso claro de falta de conexión, y que ante un fallo de red o clave ausente los errores se muestran de forma amigable sin exponer `GEMINI_API_KEY` ni stack traces.
- [ ] **Cierre manual de Git:** Revisar `git status` y `git diff` y ejecutar manualmente el commit de cierre del Sprint S5.

## Próximo paso
Revisar manualmente los cambios en el repositorio y ejecutar el commit propuesto en formato Conventional Commits:

```bash
git status
git diff
git add .
git commit -m "feat(s5): asistente ia con gemini en planeacion y observador y tope 4mb en guias"
```
