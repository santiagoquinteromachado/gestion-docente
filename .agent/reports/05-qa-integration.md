# REPORT — Agente 05: QA e Integración (Sprint S4)

## Metadatos
- Estado: ✅ Completado
- Sprint: S4 — Auditoría docente (`/auditoria`), exportación CSV segura, impresión `@media print` y guías privadas en `/planeacion` (Storage + Signed URLs)

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/05-qa-integration.md` | modificado | Informe final de QA e integración del Sprint S4: resumen de integración de los agentes 01–04 (incluyendo cierre de hallazgos de Fase 3 antes de Fase 4), salidas y conteos reales de los 4 comandos técnicos, barrido de cumplimiento S4 y estética AulaClara, Checks Humanos (navegador, Excel Windows y Supabase Cloud) y propuesta de Conventional Commit. |

## Resumen de integración (Agentes 01 a 04)
- **Agente 01 (`01-backend`)**: Amplió `src/features/planeacion/` (`planeacion.schema.ts`, `guiasStorage.ts`, `planeacion.service.ts`) manteniendo retrocompatibilidad con `RecursoPlaneacionSchema` y URLs heredadas, incorporando `RecursoStorageGuiaSchema` (`bucket: 'guias'`, PDF/JPG/PNG/WebP hasta 5 MB), rutas `${docenteId}/planeaciones/${planeacionId}/...`, `subirGuiaPlaneacion` con rollback best-effort en Storage, `obtenerUrlFirmadaGuia` (`createSignedUrl` con TTL `300` s, sin `getPublicUrl`) y `eliminarGuiaPlaneacion`. Creó además el nuevo slice `src/features/auditoria/` (`auditoria.schema.ts`, `auditoria.repository.ts`, `csvExport.ts`, `auditoria.service.ts`) con `.eq('docente_id', docenteId)` en todas las consultas y CSV seguro (BOM `\uFEFF`, RFC 4180 con `\r\n`, neutralización anti CSV/Formula Injection).
- **Agente 02 (`02-frontend`)**: Creó el Route Handler `POST /api/planeacion/guias` (`src/app/api/planeacion/guias/route.ts`) protegido con `supabase.auth.getUser()`, actualizó `planeacion/actions.ts`, `planeacion/page.tsx`, `PlaneacionBridge.tsx` y los componentes de `planeacion` (`TarjetaPlaneacion.tsx`, `FormularioPlaneacionModal.tsx`, `PlaneacionView.tsx`) para subir, abrir mediante Signed URL y eliminar guías preservando adjuntos existentes al editar. Construyó `/auditoria` (`src/app/(dashboard)/auditoria/page.tsx`, `actions.ts`, `AuditoriaView.tsx`, `ResumenMetricasAuditoria.tsx`, `types.ts`), integró la navegación en `Sidebar.tsx` y el acceso móvil en `CuentaDocenteView.tsx` manteniendo `BottomNav.tsx` con 4 destinos, y añadió reglas `@media print` en modo claro en `src/app/globals.css`.
- **Agente 03 (`03-security`)**: Auditó todo el alcance S4 (Storage `'guias'`, Route Handler `/api/planeacion/guias`, `auditoria`, `csvExport`, Server Actions y componentes `'use client'`) y verificó el **cierre completo de los 2 hallazgos detectados en Fase 3 antes de iniciar Fase 4**:
  1. **[CERRADO — MEDIA]** Bloqueo explícito de `RecursoStorageGuia` en `crearPlaneacion` (`FORBIDDEN`) y filtro por `perteneceRutaGuiaADocente(recurso.path, docenteId, datos.id)` en `eliminarPlaneacion` (`src/features/planeacion/services/planeacion.service.ts`).
  2. **[CERRADO — BAJA]** Validación de firma binaria (*magic bytes*: `%PDF-`, JPEG, PNG, WEBP) mediante `validarFirmaBinariaGuia` en `src/features/planeacion/services/guiasStorage.ts` invocada dentro de `subirGuiaPlaneacion`.
  Reporte `.agent/reports/03-security.md` cerrado con `0` hallazgos ALTA, `0` MEDIA y `0` BAJA.
- **Agente 04 (`04-testing`)**: Añadió 3 nuevas suites S4 (`csvExport.test.ts`: `8` tests, `auditoria.service.test.ts`: `8` tests, `guiasStorage.test.ts`: `10` tests) sin modificar archivos de producción ni las `13` suites previas (`151` tests), alcanzando `16` archivos y `177` pruebas en verde.

## Comandos ejecutados (Suite de verificación técnica)
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0` (`EXIT:0`). `0` errores de TypeScript en modo estricto. |
| `npm run lint` | ✅ | Exit code `0` (`EXIT:0`). `> gestion-docente@0.1.0 lint` / `> eslint`, `0` errores ni advertencias. |
| `npx vitest run` | ✅ | Exit code `0` (`EXIT:0`). `Test Files  16 passed (16)`, `Tests  177 passed (177)` en `23.60s` (`0` fallos, `0` omitidas). |
| `npm run build` | ✅ | Exit code `0` (`EXIT:0`, ejecutado con `BypassSandbox: false`). Next.js `16.5.0 (Turbopack)` compilado en `7.9s`, TypeScript en `12.1s`, `11/11` páginas estáticas/rutas generadas en `646ms`. |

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

 ✓ src/shared/supabase/offlineQueue.s2.test.ts (4 tests) 83ms
 ✓ src/features/auditoria/services/auditoria.service.test.ts (8 tests) 96ms
 ✓ src/features/carga-academica/schemas/carga-academica.schemas.test.ts (37 tests) 46ms
 ✓ src/features/planeacion/services/guiasStorage.test.ts (10 tests) 103ms
 ✓ src/features/planeacion/services/planeacion.service.test.ts (15 tests) 59ms
 ✓ src/shared/utils/fechaAula.test.ts (8 tests) 57ms
 ✓ src/features/observador/services/observador-bandeja.test.ts (12 tests) 37ms
 ✓ src/shared/supabase/offlineQueue.s3.test.ts (8 tests) 31ms
 ✓ src/features/observador/schemas/observacion.schema.test.ts (11 tests) 23ms
 ✓ src/features/observador/services/observador.service.test.ts (5 tests) 36ms
 ✓ src/features/asistencia/services/asistencia.service.test.ts (11 tests) 49ms
 ✓ src/shared/supabase/offlineQueue.test.ts (8 tests) 34ms
 ✓ src/features/auth/schemas/login.schema.test.ts (12 tests) 20ms
 ✓ src/shared/errors/DomainError.test.ts (12 tests) 12ms
 ✓ src/features/auditoria/services/csvExport.test.ts (8 tests) 22ms
 ✓ src/features/carga-academica/services/parseEstudiantesPegados.test.ts (8 tests) 23ms

 Test Files  16 passed (16)
      Tests  177 passed (177)
   Start at  07:20:14
   Duration  23.60s (import 87%, tests 6%, transform 4%, worker 3%)

EXIT:0
```

#### `npm run build`
```text
> gestion-docente@0.1.0 build
> next build

▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 128ms

⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.

  To migrate automatically, run:
  npx @next/codemod@canary middleware-to-proxy .

  Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
  Creating an optimized production build ...
✓ Compiled successfully in 7.9s
  Running TypeScript ...
  Finished TypeScript in 12.1s ...
  Collecting page data using 1 worker ...
  Generating static pages using 1 worker (11/11) in 646ms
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

## Verificación de seguridad y estética AulaClara (Barrido S4)
| Regla verificada | Método / Alcance | Resultado |
|---|---|---|
| Patrones prohibidos (`getPublicUrl`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`) | `Select-String` en `src/**/*.{ts,tsx,css}` excluyendo `*.test.ts` (en `guiasStorage.test.ts` hay 3 aserciones negativas `expect(getPublicUrlMock).not.toHaveBeenCalled()`) | ✅ `0` usos en código de producción (`PROD_PROHIBITED_COUNT=0`) |
| Referencias a bucket `'evidencias'` en `src/` | `Select-String` en `src/**/*.{ts,tsx,css}` excluyendo `*.test.ts` (en `guiasStorage.test.ts` hay 2 pruebas negativas que verifican el rechazo de `bucket: 'evidencias'`) | ✅ `0` usos en código de producción (`PROD_EVIDENCIAS_COUNT=0`) |
| Aislamiento UI sin Supabase (`@/shared/supabase/*` o `@supabase/`) en componentes `'use client'` | `Select-String` sobre los `10` archivos `'use client'` del alcance S4 (`AuditoriaView.tsx`, `ResumenMetricasAuditoria.tsx`, `FormularioPlaneacionModal.tsx`, `PlaneacionView.tsx`, `TarjetaPlaneacion.tsx`, `PlaneacionBridge.tsx`, `BottomNav.tsx`, `DashboardShell.tsx`, `Sidebar.tsx`, `SyncStatusBadge.tsx`). En el barrido global de los `26` archivos `'use client'` de `src/`, solo los preexistentes `LogoutButton.tsx` y `OfflineQueueBridge.tsx` importan `offlineQueue`. | ✅ `0` incumplimientos en alcance S4 (`SCOPE_SUPABASE_MATCHES=0`) |
| Integridad de archivos protegidos y sin alcance S4 | `git status --short -- supabase/schema.sql supabase/storage_policies.sql next.config.ts package.json src/features/observador/` | ✅ `0` cambios (`GIT_UNTOUCHED_CHANGES=0`) |
| Vertical Slice y presencia de archivos S4 | `Test-Path` de `30` archivos clave S4 y ausencia de carpetas raíz prohibidas (`app/`, `components/`, `hooks/`, `services/`, `types/`) | ✅ `30/30` archivos presentes (`MISSING=0`), `0` carpetas raíz prohibidas |
| Cierre de auditoría de seguridad | Lectura directa de `.agent/reports/03-security.md` | ✅ `0` hallazgos ALTA, `0` MEDIA, `0` BAJA (2 hallazgos previos cerrados) |

## Blockers / Hallazgos
- **Ningún blocker para el cierre del Sprint S4.**
- Advertencias informativas no bloqueantes heredadas de la configuración base del repositorio:
  1. `npm run build` muestra la advertencia de Next.js 16.5.0 sobre `middleware` frente a `proxy`.
  2. `npx vitest run` muestra la advertencia de Vite sobre sintaxis ESM en `vitest.config.ts` (`configLoader: 'native'`).

## Checks Humanos (Validación en navegador, Excel Windows y Supabase Cloud para cerrar S4)
- [ ] **Supabase Cloud Storage (`guias`):** Verificar en el dashboard/SQL Editor de Supabase Cloud que `supabase/storage_policies.sql` está ejecutado, que el bucket privado `guias` (`public = false`) existe y que la política `"Docente gestiona sus guias"` restringe acceso por `(storage.foldername(name))[1] = auth.uid()::text`.
- [ ] **Subida, apertura y eliminación de guías privadas en `/planeacion`:**
  - Subir un PDF y una imagen (`JPG`/`PNG`/`WEBP`) válidos de tamaño `<= 5 MB` a una planeación existente y confirmar su visualización inmediata con etiqueta `PDF`/`IMG` y tamaño formateado.
  - Intentar subir un archivo `> 5 MB` o de tipo no permitido (ej. `.html`, `.svg`, `.exe`) o un archivo con extensión cambiada (*magic bytes* inválidos) y confirmar rechazo claro en UI/API sin romper la sesión.
  - Hacer clic en `"Abrir guía"` y comprobar que abre mediante URL firmada temporal (`createSignedUrl` con TTL 300s) sin exponer rutas públicas.
  - Editar la planeación desde el modal verificando que los adjuntos privados existentes se muestran en solo lectura y se conservan íntegros al guardar.
  - Eliminar la guía con confirmación en línea y comprobar que desaparece tanto de `planeaciones.recursos_urls` como del bucket `guias` en Supabase Storage.
- [ ] **Filtros combinados en `/auditoria`:**
  - Probar filtrado por rango de fechas en `America/Bogota` (incluyendo registros creados después de las 19:00 COT), grupo, materia (dependiente del grupo), estudiante, búsqueda textual (sin tildes/mayúsculas) e inclusión/exclusión de observaciones anuladas comprobando el badge y el `motivo_anulacion`.
- [ ] **Exportación CSV segura en Excel Windows:**
  - Descargar `Consolidado`, `Asistencias`, `Observaciones` y `Planeaciones`.
  - Abrir los `.csv` en Microsoft Excel en Windows comprobando tildes y eñes legibles (BOM UTF-8 `\uFEFF`), columnas correctamente separadas/escapadas (comas y saltos de línea) y que celdas con valores iniciados por `=`, `+`, `-`, `@` (ej. nota con `=1+1` o `+CMD`) aparezcan neutralizadas con apóstrofo inicial sin ejecutarse como fórmula.
- [ ] **Vista imprimible (`@media print`) en modo claro:**
  - Pulsar `"Imprimir"` (`window.print()`) en `/auditoria` y verificar en la vista previa que se ocultan `Sidebar`, `BottomNav` y controles `[data-print-hide="true"]`, se imprimen las 3 secciones (Asistencias, Observaciones y Planeaciones) sobre fondo `#ffffff` con texto `#191B23` y sin cortes bruscos dentro de tarjetas.
- [ ] **Navegación escritorio y móvil:**
  - Confirmar en escritorio el destino `Auditoría` (`/auditoria`) en `Sidebar`.
  - Confirmar en móvil que `BottomNav` conserva exactamente 4 destinos (`Inicio`, `Planeación`, `Gestión`, `Cuenta`) y que `/cuenta` ofrece acceso directo a `/auditoria` desde `"Reportes y auditoría"`.
- [ ] **Cierre manual de Git:** Revisar `git status` y `git diff` y ejecutar el commit manualmente antes de iniciar Sprint S5.

## Próximo paso
Revisar manualmente los cambios en el repositorio y ejecutar el commit propuesto en formato Conventional Commits:

```bash
git status
git diff
git add .
git commit -m "feat(s4): auditoria docente con exportacion csv y guias privadas en planeacion"
```
