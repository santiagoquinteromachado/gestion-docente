# CHECKLIST — Gates de Validación (Sprint Activo: S4)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S4)
- [x] Rama `develop` limpia (`git status --short` vacío) y `next.config.ts` intacto (sin `cacheComponents` ni `partialPrefetching`)
- [x] `supabase/schema.sql` y `supabase/storage_policies.sql` verificados sin migraciones SQL en S4 (bucket `'guias'` exige `(storage.foldername(name))[1] = auth.uid()::text`)
- [x] `GEMINI_API_KEY`, `justificacion_ia`, tabla `observaciones` (como destino de adjuntos) y bucket `'evidencias'` confirmados fuera de alcance en S4
- [x] Línea base S1–S3 confirmada en verde (`13` archivos, `151/151` tests en `npx vitest run`)

## Gate 1 — Tras Agente 01 (Backend · S4)
**Checks Automáticos:**
- [x] `src/features/planeacion/` ampliado con retrocompatibilidad 100% (`RecursoPlaneacionSchema`, `RecursoUrlStringSchema`, `RecursoStorageGuiaSchema`), `guiasStorage.ts` y métodos `subirGuiaPlaneacion`, `obtenerUrlFirmadaGuia` (sin `getPublicUrl`), `eliminarGuiaPlaneacion`
- [x] `src/features/auditoria/` creado (`auditoria.schema.ts`, `auditoria.repository.ts`, `auditoria.service.ts`, `csvExport.ts`) con `.eq('docente_id', docenteId)` en todas las consultas y CSV seguro (BOM `\uFEFF`, RFC 4180, anti CSV/Formula Injection)
- [x] 0 usos de `getPublicUrl`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()` y `toISOString().slice(0, 10)` en `src/`
- [x] `npx tsc --noEmit` (0 errores en backend S4; 5 errores temporales en UI/Actions S3 de planeación pendientes de Fase 2), `npm run lint` y `npx vitest run` (`151/151` tests previos) en verde
- [x] `.agent/reports/01-backend.md` actualizado para S4

## Gate 2 — Tras Agente 02 (Frontend · S4)
**Checks Automáticos:**
- [x] Route Handler `src/app/api/planeacion/guias/route.ts` y Server Actions (`planeacion/actions.ts`, `auditoria/actions.ts`) saneados con `DomainError` + `toSafeUserMessage` y `auth.getUser()`
- [x] Ruta `/auditoria` y componentes (`ResumenMetricasAuditoria.tsx`, `AuditoriaView.tsx`) creados con filtros combinados, descarga CSV, impresión `@media print` en modo claro e integración en `Sidebar` + acceso desde `/cuenta` (manteniendo `BottomNav` con 4 destinos)
- [x] `/planeacion` integrado con carga (PDF/JPG/PNG/WebP máx. 5 MB), apertura por Signed URL temporal y eliminación de guías preservando adjuntos existentes al editar
- [x] Estética AulaClara estricta (0 `dark:*`, 0 `--color-dark-*`, 0 imports de Supabase en componentes `'use client'`) y `next.config.ts` sin cambios
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con `0` errores
- [x] `.agent/reports/02-frontend.md` actualizado para S4

## Gate 3 — Tras Agente 03 (Security · S4)
**Checks Automáticos:**
- [x] Auditoría completa de `auditoria`, `guiasStorage.ts`, `planeacion.service.ts`, `api/planeacion/guias/route.ts` y `csvExport.ts` sin fugas ni bypassed RLS/Storage (incluyendo cierre de hallazgos MEDIA y BAJA)
- [x] 0 usos de `getPublicUrl`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()`, `toISOString().slice(0, 10)` y `dark:*`
- [x] `.agent/reports/03-security.md` actualizado para S4 con **0 hallazgos de severidad ALTA** (`0 ALTA`, `0 MEDIA`, `0 BAJA`)

## Gate 4 — Tras Agente 04 (Testing · S4)
**Checks Automáticos:**
- [x] Nuevas suites S4 creadas (`csvExport.test.ts`, `auditoria.service.test.ts`, `guiasStorage.test.ts`)
- [x] `npx vitest run` pasa en verde conservando las `151` pruebas previas + nuevas suites S4 (`0` fallos, `0` omitidas; `16` archivos, `177` tests)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S4

## Gate 5 — Tras Agente 05 (QA · S4)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S4 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S4):**
- [ ] En Supabase Cloud, confirmar que `supabase/storage_policies.sql` está aplicado y el bucket privado `guias` activo
- [ ] En `/planeacion`, subir un PDF/imagen <= 5 MB, rechazar > 5 MB o MIME no permitido, abrir mediante Signed URL temporal, editar la planeación preservando la guía y eliminarla
- [ ] En `/auditoria`, filtrar por fechas (`America/Bogota`), grupo, materia, estudiante, búsqueda e inclusión de observaciones anuladas (`motivo_anulacion`)
- [ ] Descargar CSV en Excel Windows comprobando tildes (`\uFEFF`) y neutralización de fórmulas (`=`, `+`, `-`, `@`), y validar vista de impresión (`window.print()`) en modo claro
- [ ] Validar acceso móvil a `/auditoria` desde `/cuenta` y navegación en `Sidebar` (escritorio)
- [ ] Revisar `git diff` y ejecutar `git commit` manualmente antes de iniciar S5
