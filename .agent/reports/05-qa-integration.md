# REPORT — Agente 05: QA e Integración (Sprint S3)

## Metadatos
- Estado: ✅ Completado
- Sprint: S3 — Bandeja de revisión PC (`/pendientes`), Planeación de clases (`/planeacion`), `DomainError` y `offlineQueue` fail-closed

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/05-qa-integration.md` | modificado | Informe final de QA e integración del Sprint S3: resumen de integración de los agentes 01–04, resultados reales de los 4 comandos de verificación técnica, barrido de reglas de seguridad y arquitectura AulaClara, Checks Humanos (navegador y Supabase) y propuesta de Conventional Commit. |

## Resumen de integración (Agentes 01 a 04)
- **Agente 01 (`01-backend`)**: Implementó `src/shared/errors/DomainError.ts` (`DomainError`, `isDomainError`, `toSafeUserMessage`), lo integró en `serviceHelpers.ts` y los servicios de dominio (`carga-academica`, `asistencia`, `observador`, `planeacion`), endureció `src/shared/supabase/offlineQueue.ts` en modo *fail-closed* (`auth.getUser()` y `.eq('docente_id', docenteId)` obligatorios), completó la bandeja PC de `observador` y creó el slice `planeacion` (`schemas`, `repositories`, `services`).
- **Agente 02 (`02-frontend`)**: Adoptó `toSafeUserMessage` en todas las Server Actions de `(dashboard)`, `clase/[asignacionId]`, `pendientes` y `planeacion`; actualizó `Sidebar` (5 destinos) y `BottomNav` (4 destinos) con `AulaIcons`; integró `BandejaPendientesPanel` en `/` (escritorio) + enlace móvil y vista `/pendientes` (`BandejaRevisionPcView`); y construyó `/planeacion` (`PlaneacionView`, `TarjetaPlaneacion`, `FormularioPlaneacionModal`, `PlaneacionBridge`) con respaldo en `offlineQueue` para el cambio de `ejecutada`.
- **Agente 03 (`03-security`)**: Auditó el Sprint S3 cerrando los 2 hallazgos BAJA de S2 (`DomainError`/`toSafeUserMessage` y `offlineQueue.ts` *fail-closed*), confirmó defensa en profundidad (`.eq('docente_id', docenteId)`) en `observador` y `planeacion`, verificó 0 hallazgos ALTA/MEDIA/BAJA y creó `supabase/storage_policies.sql` idempotente para los buckets privados `'guias'` y `'evidencias'`.
- **Agente 04 (`04-testing`)**: Actualizó `src/shared/supabase/offlineQueue.test.ts` (8 tests S1) al modo *fail-closed* y añadió 4 suites nuevas (`DomainError.test.ts`: 12, `offlineQueue.s3.test.ts`: 8, `observador-bandeja.test.ts`: 12, `planeacion.service.test.ts`: 15), alcanzando 13 archivos y 151 pruebas pasando al 100%.

## Comandos ejecutados (Suite de verificación técnica)
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0` (`EXIT:0`). 0 errores de TypeScript en modo estricto. |
| `npm run lint` | ✅ | Exit code `0` (`EXIT:0`). `> gestion-docente@0.1.0 lint` / `> eslint`, 0 errores ni advertencias. |
| `npx vitest run` | ✅ | Exit code `0` (`EXIT:0`). `Test Files  13 passed (13)`, `Tests  151 passed (151)` en `29.38s` (`0` fallos, `0` omitidas). |
| `npm run build` | ✅ | Exit code `0` (`EXIT:0`, ejecutado con `BypassSandbox: false`). Next.js `16.5.0 (Turbopack)` compilado en `10.2s`, TypeScript en `9.0s`, `9/9` páginas estáticas/rutas generadas en `805ms`. |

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

 ✓ src/shared/supabase/offlineQueue.s2.test.ts (4 tests) 90ms
 ✓ src/shared/utils/fechaAula.test.ts (8 tests) 68ms
 ✓ src/features/carga-academica/services/parseEstudiantesPegados.test.ts (8 tests) 47ms
 ✓ src/features/planeacion/services/planeacion.service.test.ts (15 tests) 99ms
 ✓ src/features/asistencia/services/asistencia.service.test.ts (11 tests) 54ms
 ✓ src/features/observador/services/observador.service.test.ts (5 tests) 48ms
 ✓ src/features/auth/schemas/login.schema.test.ts (12 tests) 30ms
 ✓ src/features/observador/services/observador-bandeja.test.ts (12 tests) 82ms
 ✓ src/features/carga-academica/schemas/carga-academica.schemas.test.ts (37 tests) 97ms
 ✓ src/shared/supabase/offlineQueue.test.ts (8 tests) 69ms
 ✓ src/features/observador/schemas/observacion.schema.test.ts (11 tests) 45ms
 ✓ src/shared/supabase/offlineQueue.s3.test.ts (8 tests) 49ms
 ✓ src/shared/errors/DomainError.test.ts (12 tests) 21ms

 Test Files  13 passed (13)
      Tests  151 passed (151)
   Start at  17:06:19
   Duration  29.38s (import 89%, tests 5%, transform 3%, worker 3%)

EXIT:0
```

#### `npm run build`
```text
> gestion-docente@0.1.0 build
> next build

▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 231ms

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.

  To migrate automatically, run:
  npx @next/codemod@canary middleware-to-proxy .

  Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
  Creating an optimized production build ...
✓ Compiled successfully in 10.2s
  Running TypeScript ...
  Finished TypeScript in 9.0s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (9/9) in 805ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ○ /_not-found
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

## Verificación de seguridad y arquitectura AulaClara
| Regla verificada | Método / Alcance | Resultado |
|---|---|---|
| Patrones prohibidos (`GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()`, `toISOString().slice(0, 10)`) | `Select-String` en `src/**/*.{ts,tsx,css}` | ✅ `0` incumplimientos (`CHECK1_COUNT=0`) |
| Estética AulaClara modo claro (`dark:*`, `--color-dark-*`, `@custom-variant dark`) | `Select-String` en `src/**/*.{ts,tsx,css}` | ✅ `0` incumplimientos (`CHECK2_COUNT=0`) |
| Aislamiento UI sin Supabase (`@/shared/supabase/client`, `@/shared/supabase/server`, `@supabase/`) | `Select-String` en 23 archivos `'use client'` (excluyendo `offlineQueue.ts` y tests) | ✅ `0` incumplimientos (`CHECK3_CLIENT_FILES=23 CHECK3_MATCHES=0`) |
| Vertical Slice sin carpetas raíz prohibidas (`app/`, `components/`, `hooks/`, `services/`, `types/`) | `Test-Path` en raíz del repositorio | ✅ `0` carpetas prohibidas |
| Políticas idempotentes de Storage y auditoría de seguridad | Existencia de `supabase/storage_policies.sql` + lectura de `.agent/reports/03-security.md` | ✅ Script existente (`Test-Path = True`) y `0` hallazgos ALTA/MEDIA/BAJA |

## Blockers / Hallazgos
- **Ningún blocker para el cierre del Sprint S3.**
- Advertencias informativas no bloqueantes heredadas de la configuración actual:
  1. `npm run build` muestra la advertencia de Next.js 16.5.0 sobre `middleware` frente a `proxy`.
  2. `npx vitest run` muestra la advertencia de Vite sobre sintaxis ESM en `vitest.config.ts` (`configLoader: 'native'`).

## Checks Humanos (Validación en navegador y Supabase para cerrar S3)
- [ ] **Supabase Storage idempotente:** Abrir el SQL Editor de Supabase Cloud, ejecutar `supabase/storage_policies.sql` (idealmente 2 veces seguidas para comprobar idempotencia) y confirmar la creación de los buckets privados `guias` y `evidencias` junto con las políticas `"Docente gestiona sus guias"` y `"Docente gestiona sus evidencias"`.
- [ ] **Bandeja PC en escritorio (`/`):** Iniciar sesión en computador de escritorio, verificar el panel lateral derecho `"Observaciones pendientes"` junto a la consola de Inicio (badge ámbar `"N por revisar"` o verde `"Al día"`), hacer clic en `"Formalizar"` en un ítem y confirmar navegación directa a `/pendientes?seleccionar=<id>`.
- [ ] **Bandeja `/pendientes` en móvil y escritorio:** Probar el acceso móvil desde Inicio hacia `/pendientes`, usar `"Copiar nota rápida al detalle"`, editar el detalle formal, guardar con `"Guardar y marcar revisada"` (y probar `"Guardar borrador"` + anulación lógica con confirmación) verificando que los contadores `"Por revisar (N)"` / `"Formalizadas (M)"` y el badge en `/` se actualizan inmediatamente.
- [ ] **CRUD de `/planeacion`:** Navegar desde `Sidebar` / `BottomNav` a `/planeacion`, crear una planeación con fecha en `America/Bogota`, objetivo pedagógico y recursos URL (`http`/`https`), verificar filtros por materia/estado y buscador, editar la planeación y probar la eliminación con confirmación en línea.
- [ ] **Fallback offline de `ejecutada` en `/planeacion`:** Desactivar red en DevTools (modo Offline), pulsar el botón de marcar planeación como `ejecutada`, confirmar el estado optimista / indicador pendiente en `<SyncStatusBadge />`, reactivar red y verificar que al vaciar la cola offline (`gd:offline-queue-flushed`) el estado persiste en Supabase tras recargar.
- [ ] **Limpieza de errores de dominio vs errores técnicos:** Provocar una validación inválida (ej. descripción formal insuficiente o URL sin protocolo `http`/`https`) y confirmar mensaje claro de dominio en español; simular un fallo técnico de red/BD y verificar que la UI muestre únicamente un mensaje genérico seguro sin exponer trazas, códigos SQL crudos ni detalles internos.
- [ ] **Cierre de Git manual:** Revisar `git status` y `git diff` y ejecutar el commit manualmente antes de iniciar Sprint S4.

## Próximo paso
Revisar manualmente los cambios en el repositorio y ejecutar el commit propuesto en formato Conventional Commits:

```bash
git status
git diff
git add .
git commit -m "feat(s3): bandeja de revision pc, planeacion de clases y endurecimiento offline/errores"
```
