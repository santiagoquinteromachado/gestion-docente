# REPORT — Agente 02: Frontend / PWA (Sprint S4)

## Metadatos
- Estado: ✅ Completado
- Sprint: S4 — Guías privadas en `/planeacion` (Storage + Signed URLs) y Ruta `/auditoria` (filtros combinados, métricas, CSV seguro e impresión `@media print`)

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/app/api/planeacion/guias/route.ts` | creado | Route Handler `POST` protegido con `supabase.auth.getUser()` (`401` si no hay sesión), valida `planeacionId` y `archivo` (`> 0` y `<= MAX_TAMANO_GUIA_BYTES` 5 MB), delega en `createPlaneacionService(supabase).subirGuiaPlaneacion(...)`, ejecuta `revalidatePath('/planeacion')` y `revalidatePath('/auditoria')`, devuelve `201` y mapea `DomainError.code` (`400`/`401`/`403`/`404`/`409`/`500`) saneado con `toSafeUserMessage`. |
| `src/features/planeacion/components/types.ts` | modificado | Actualiza `recursos_urls` a `RecursoPlaneacionMixto[]`, exporta `RecursoEnlaceItem = RecursoEnlacePlaneacion` y agrega `subirGuiaPlaneacion`, `obtenerUrlFirmadaGuia` y `eliminarGuiaPlaneacion` a `PlaneacionAcciones`. |
| `src/app/(dashboard)/planeacion/actions.ts` | modificado | Agrega `revalidatePath('/auditoria')` en todas las mutaciones, resuelve tipos `RecursoPlaneacionMixto[]` e implementa `obtenerUrlFirmadaGuiaAction` y `eliminarGuiaPlaneacionAction` validadas con Zod, `getClienteAutenticado()` (`auth.getUser()`) y `toSafeUserMessage`. |
| `src/app/(dashboard)/planeacion/page.tsx` | modificado | Resuelve tipado `PlaneacionItem.recursos_urls: RecursoPlaneacionMixto[]` y deriva `anioActual` desde `obtenerFechaAulaHoy()`. |
| `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` | modificado | Conecta `subirGuiaPlaneacion` contra `POST /api/planeacion/guias` con `FormData` verificando `response.redirected` y `content-type: application/json` para detectar expiración de sesión, además de `obtenerUrlFirmadaGuiaAction` y `eliminarGuiaPlaneacionAction`. Cero imports de Supabase. |
| `src/features/planeacion/components/TarjetaPlaneacion.tsx` | modificado | Renderiza recursos retrocompatibles (`esRecursoStorageGuia`, `esRecursoEnlaceObjeto`, `esRecursoUrlString`), tarjetas de guías privadas con etiqueta `PDF`/`IMG`, tamaño formateado, `"Abrir guía"` (Signed URL temporal), `"Quitar"` con confirmación en línea y carga directa `<input type="file" accept=".pdf,image/jpeg,image/png,image/webp" />` con prevalidación en cliente de MIME, 5 MB y cupo `< 10`. |
| `src/features/planeacion/components/FormularioPlaneacionModal.tsx` | modificado | Separa enlaces editables de `adjuntosStorage` (`esRecursoStorageGuia`), muestra los adjuntos privados existentes en solo lectura y los preserva íntegros dentro de `recursos_urls` al guardar cambios. |
| `src/features/planeacion/components/PlaneacionView.tsx` | modificado | Conecta `handleSubirGuia`, `handleAbrirGuia` y `handleEliminarGuia`, actualizando el estado local de `planeaciones` y `feedback`. |
| `src/shared/ui/AulaIcons.tsx` | modificado | Agrega los iconos SVG `clipboard_list`, `download`, `printer`, `upload` y `file_text` a `AulaIconName`. |
| `src/shared/ui/Sidebar.tsx` | modificado | Agrega el destino `Auditoría` (`/auditoria`, icono `clipboard_list`) después de `Planeación`. |
| `src/shared/ui/BottomNav.tsx` | modificado | Mantiene `grid-cols-4` con exactamente 4 destinos (`Inicio`, `Planeación`, `Gestión`, `Cuenta`), marcando activa `Cuenta` también en `/auditoria`. |
| `src/app/(dashboard)/cuenta/CuentaDocenteView.tsx` | modificado | Agrega la fila `"Reportes y auditoría"` con enlace `<Link href="/auditoria">Abrir</Link>` para acceso directo en móvil. |
| `src/app/globals.css` | modificado | Agrega reglas `@media print` en modo claro limpio (`#ffffff` / `#191B23`), ocultando `aside`, `nav` y `[data-print-hide="true"]` y aplicando `break-inside: avoid` en tarjetas y filas de reporte. |
| `src/features/auditoria/components/types.ts` | creado | DTOs serializables puros para el módulo de auditoría (`ReporteAuditoriaDTO`, `CatalogosAuditoriaDTO`, `AsistenciaAuditoriaDTO`, `ObservacionAuditoriaDTO`, `PlaneacionAuditoriaDTO`, `AccionAuditoriaResultado`) sin imports de Supabase. |
| `src/features/auditoria/components/ResumenMetricasAuditoria.tsx` | creado | Tarjetas AulaClara para Asistencias, Observaciones y Planeaciones (con barra accesible `role="progressbar"`). |
| `src/features/auditoria/components/AuditoriaView.tsx` | creado | Vista `'use client'` sin imports de Supabase con cabecera `"Auditoría y reportes"`, `<SyncStatusBadge />`, selector + descarga CSV (`generarCsvConsolidado`, `generarCsvAsistencias`, `generarCsvObservaciones`, `generarCsvPlaneaciones`, `construirNombreArchivoCsv`), botón `"Imprimir"` (`window.print()`), filtros combinados dependientes del grupo, pestañas en pantalla (y vista completa de las 3 secciones en `@media print`) con motivo de anulación destacado y recursos privados etiquetados. |
| `src/app/(dashboard)/auditoria/actions.ts` | creado | Server Action `consultarAuditoriaAction` validada con `FiltroAuditoriaSchema`, `supabase.auth.getUser()`, `createAuditoriaService(supabase).consultarReporteAuditoria(...)`, mapeo a DTO serializable y `toSafeUserMessage`. |
| `src/app/(dashboard)/auditoria/page.tsx` | creado | Server Component protegido (`auth.getUser()` -> `redirect('/login')`) envuelto en `<Suspense>` usando `obtenerRangoAuditoriaPorDefecto()` (`America/Bogota`) y renderizando `<AuditoriaView />`. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, `0` errores en todo el repositorio. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, sin errores ni advertencias. |
| `npm run build` (`BypassSandbox: false`) | ✅ | Exit code `0`; Next.js 16.5.0 (Turbopack) compiló `/`, `/_not-found`, `/api/planeacion/guias`, `/auditoria`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login`, `/pendientes` y `/planeacion`. |
| `Select-String` en `src/` | ✅ | `0` usos de `dark:`, `--color-dark-`, `@custom-variant dark`, `getPublicUrl`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `getSession()`, `toISOString().slice(0, 10)` y `0` imports de `@/shared/supabase` o `@supabase/` en todos los componentes `'use client'` nuevos/modificados (`LogoutButton.tsx` y `OfflineQueueBridge.tsx` preexistentes solo importan `offlineQueue`). |

## Checks del Gate
- [x] `next.config.ts`, repositorios, servicios, esquemas Zod, `src/shared/supabase/*`, SQL y `*.test.ts` intactos.
- [x] Modo claro exclusivo AulaClara y diseño táctil (`min-h-12` / `min-h-[44px]`).
- [x] Route Handler `POST /api/planeacion/guias` y Server Actions protegidas con `auth.getUser()` + `toSafeUserMessage`.
- [x] Ruta `/auditoria` con filtros combinados, CSV seguro con BOM/CRLF y vista imprimible `@media print`.
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` ejecutados y en verde tras la última edición de código.
