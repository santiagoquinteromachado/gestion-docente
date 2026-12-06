# CHECKLIST — Gates de Validación (Sprint Activo: S3)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S3)
- [x] Rama `develop` verificada, `supabase/schema.sql` vigente para `observaciones` y `planeaciones`
- [x] `GEMINI_API_KEY` confirmada fuera de alcance en S3 (reservada para S5)
- [x] `.agent/skills/frontend-aula-ux/SKILL.md` vigente con sistema de diseño AulaClara (modo claro exclusivo)
- [x] Base S1+S2+S2.5 intacta (`104/104` tests, `next.config.ts` sin `cacheComponents`/`partialPrefetching`)

## Gate 1 — Tras Agente 01 (Backend · S3)
**Checks Automáticos:**
- [x] `src/shared/errors/DomainError.ts` creado y adoptado en `serviceHelpers.ts` y servicios de dominio
- [x] `src/shared/supabase/offlineQueue.ts` endurecido en modo fail-closed (`auth.getUser()` y `.eq('docente_id', user.id)` incondicionales)
- [x] `src/features/observador/` completado para bandeja PC (`RevisarObservacionPcSchema`, `listarBandejaDocente`, `actualizarRevisionPc`, `obtenerBandejaObservaciones`, `revisarObservacionEnPc`)
- [x] `src/features/planeacion/{schemas,repositories,services}/` creados respetando `supabase/schema.sql`, `America/Bogota` y `.eq('docente_id', docenteId)`
- [x] `npx tsc --noEmit` y `npm run lint` pasan con 0 errores
- [x] `.agent/reports/01-backend.md` actualizado para S3

## Gate 2 — Tras Agente 02 (Frontend · S3)
**Checks Automáticos:**
- [x] Todas las Server Actions usan `toSafeUserMessage` de `@/shared/errors/DomainError`
- [x] Bandeja de pendientes integrada en escritorio junto a Inicio (`/`) y vista dedicada `/pendientes` para revisar/formalizar observaciones en PC
- [x] Ruta `/planeacion` creada e integrada como destino real en `Sidebar` y `BottomNav` con filtros, creación, edición y estado de ejecución (`offlineQueue`)
- [x] Estética AulaClara estricta (0 `dark:*`, 0 `--color-dark-*`, 0 fotos estáticas, 0 datos mock, 0 imports de Supabase en `components/` o `src/shared/ui/`)
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con 0 errores
- [x] `.agent/reports/02-frontend.md` actualizado para S3

## Gate 3 — Tras Agente 03 (Security · S3)
**Checks Automáticos:**
- [x] 0 usos de `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()` y `toISOString().slice(0, 10)` en `src/`
- [x] `DomainError`/`toSafeUserMessage` y `offlineQueue.ts` fail-closed verificados
- [x] `.eq('docente_id', docenteId)` verificado en todos los repositorios de `observador` y `planeacion`
- [x] `supabase/storage_policies.sql` idempotente creado para buckets privados `'guias'` y `'evidencias'`
- [x] `.agent/reports/03-security.md` actualizado para S3 con **0 hallazgos de severidad ALTA**

## Gate 4 — Tras Agente 04 (Testing · S3)
**Checks Automáticos:**
- [x] Mocks de S1 en `src/shared/supabase/offlineQueue.test.ts` actualizados para modo fail-closed (`auth.getUser` + `.eq('docente_id', ...)`)
- [x] Suites nuevas S3 creadas (`DomainError`, `offlineQueue` fail-closed, `observador` bandeja PC y `planeacion`)
- [x] `npx vitest run` pasa en verde conservando las 104 pruebas previas + nuevas suites S3 (0 fallos)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S3

## Gate 5 — Tras Agente 05 (QA · S3)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S3 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S3):**
- [ ] En escritorio, verificar en `/` la Bandeja de Pendientes junto a Inicio y formalizar una observación en `/pendientes` marcándola como revisada en PC (`revisada_en_pc = true`)
- [ ] En móvil, entrar a `/pendientes`, revisar/editar una observación rápida y verificar que el contador pendiente se actualiza al instante
- [ ] Entrar a `/planeacion` desde `Sidebar` / `BottomNav`, crear una planeación con fecha en `America/Bogota`, objetivo y recursos URL, editarla y marcarla como ejecutada (online y offline)
- [ ] Ejecutar `git diff` y `git commit` manualmente antes de cambiar `Sprint activo` a `S4`
