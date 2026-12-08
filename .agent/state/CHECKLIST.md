# CHECKLIST — Gates de Validación (Sprint Activo: S5)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S5)
- [x] Rama `develop` verificada y `next.config.ts` / `package.json` intactos (sin instalar nuevas dependencias npm)
- [x] `supabase/schema.sql` verificado (`planeaciones.justificacion_ia` y `observaciones.detalle_formal` vigentes; 0 migraciones SQL en S5)
- [x] `.agent/skills/frontend-aula-ux/SKILL.md` vigente (modo claro exclusivo AulaClara)
- [x] Línea base S1–S4 confirmada en verde (`16` archivos, `177/177` tests en `npx vitest run`)

## Gate 1 — Tras Agente 01 (Backend · S5)
**Checks Automáticos:**
- [x] `src/shared/ai/geminiClient.ts` (solo servidor, `fetch` nativo, header `x-goog-api-key`, `AbortSignal.timeout(15000)`, Zod + `DomainError`) y `src/shared/ai/sanitizarPiiEstudiante.ts` creados
- [x] `src/features/planeacion/` ajustado a `4 MB` (`4 * 1024 * 1024`), con `justificacion_ia` persistible y método `generarJustificacionIa` con `.eq('docente_id', docenteId)` (sin guardar automáticamente)
- [x] `src/features/observador/` ampliado con `SugerirDetalleFormalIaSchema`, `findByIdConContexto` y `sugerirDetalleFormalConIa` (sanitizando PII del menor y respetando Human-in-the-Loop sin marcar `revisada_en_pc = true`)
- [x] `0` usos de `NEXT_PUBLIC_GEMINI`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()` y `toISOString().slice(0, 10)` en `src/`
- [x] `npx tsc --noEmit`, `npm run lint` y `npx vitest run` (`177/177` tests previos) pasan con `0` errores
- [x] `.agent/reports/01-backend.md` actualizado para S5

## Gate 2 — Tras Agente 02 (Frontend · S5)
**Checks Automáticos:**
- [x] Límite `4 MB` actualizado en `/api/planeacion/guias/route.ts` y `TarjetaPlaneacion.tsx` (`0` textos `'5 MB'` en código de producción `src/`)
- [x] `/planeacion` (`FormularioPlaneacionModal.tsx`, `TarjetaPlaneacion.tsx`, `actions.ts`, `PlaneacionBridge.tsx`) con campo editable `justificacion_ia`, botón `"Generar justificación con IA"`, deshabilitación offline vía `useEstadoConexion` y errores saneados con `toSafeUserMessage`
- [x] `/pendientes` (`BandejaRevisionPcView.tsx`, `actions.ts`, `page.tsx`) con botón `"Mejorar redacción con IA"`, aviso de revisión docente obligatoria (Human-in-the-Loop) y deshabilitación offline
- [x] Estética AulaClara estricta (`0` `dark:*`, `0` `--color-dark-*`, `0` imports de Supabase en UI `'use client'`, `0` referencias a `GEMINI_API_KEY` en cliente) y `next.config.ts` / `package.json` intactos
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con `0` errores
- [x] `.agent/reports/02-frontend.md` actualizado para S5

## Gate 3 — Tras Agente 03 (Security · S5)
**Checks Automáticos:**
- [x] Auditoría de confidencialidad de `GEMINI_API_KEY` (header `x-goog-api-key`, solo servidor), sanitización PII de menores, Human-in-the-Loop estricto, defensa en profundidad y tope `4 MB`
- [x] `.agent/reports/03-security.md` actualizado para S5 con **0 hallazgos de severidad ALTA** (`0 ALTA`, `0 MEDIA`, `0 BAJA`)

## Gate 4 — Tras Agente 04 (Testing · S5)
**Checks Automáticos:**
- [x] `src/features/planeacion/services/guiasStorage.test.ts` actualizado al tope de `4 MB` y nuevas suites S5 creadas (`sanitizarPiiEstudiante.test.ts`, `geminiClient.test.ts`, `planeacion-ia.test.ts`, `observador-ia.test.ts`)
- [x] `npx vitest run` pasa en verde conservando los `177` tests previos + nuevas suites S5 (`0` fallos, `0` omitidas; `20` archivos, `198` tests)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S5

## Gate 5 — Tras Agente 05 (QA · S5)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S5 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S5):**
- [ ] Configurar `GEMINI_API_KEY` en `.env.local` y en variables de entorno de Vercel (sin prefijo `NEXT_PUBLIC_`), y reiniciar servidor de desarrollo / deploy
- [ ] En `/planeacion`, probar `"Generar justificación con IA"`, editar el borrador generado, guardar y verificar persistencia de `justificacion_ia` en tarjeta y base de datos
- [ ] En `/planeacion`, intentar subir una guía `> 4 MB` (ej. 4.5 MB) confirmando rechazo limpio de `4 MB` para evitar `413 Content Too Large` en Vercel
- [ ] En `/pendientes`, probar `"Mejorar redacción con IA"` verificando que nunca incluye datos personales sensibles, no guarda automáticamente (`revisada_en_pc` sigue en `false` hasta confirmar) y permite editar antes de guardar
- [ ] Probar comportamiento sin conexión (DevTools Offline): botones de IA deshabilitados y manejo limpio de errores sin exponer claves ni trazas
- [ ] Revisar `git status` / `git diff` y ejecutar el commit manual de cierre S5
