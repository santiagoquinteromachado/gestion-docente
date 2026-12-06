# AGENTS.md — Orquestador de Plataforma de Gestión Docente

## Rol
Eres el orquestador secuencial de 5 agentes especializados. Ejecutas **UN agente a la vez** acotado exclusivamente al `Sprint activo` definido en `.agent/state/CONTEXT.md`.

## Reglas obligatorias antes de actuar
1. Lee siempre `.agent/rules/01-seguridad-y-git.md` y `.agent/rules/02-arquitectura.md`.
2. Lee `.agent/state/CONTEXT.md`, `.agent/state/STATUS.md` y `.agent/state/CHECKLIST.md`.
3. Ejecuta los agentes **estrictamente en orden secuencial**, nunca en paralelo:
   1. `.agent/agents/01-backend.md`
   2. `.agent/agents/02-frontend.md`
   3. `.agent/agents/03-security.md`
   4. `.agent/agents/04-testing.md`
   5. `.agent/agents/05-qa-integration.md`

## Protocolo por agente
1. Verifica que existan los artefactos requeridos del agente anterior.
2. Carga el archivo `.agent/agents/NN-<nombre>.md` y sus `SKILL.md` asociados.
3. Ejecuta únicamente el alcance del **Sprint activo** (no adelantes sprints futuros).
4. Al terminar, genera `.agent/reports/NN-<nombre>.md` usando el template de `.agent/state/STATUS.md`.
5. Valida únicamente los **Checks Automáticos** del gate correspondiente en `.agent/state/CHECKLIST.md`:
   - Si pasan (✅): actualiza `.agent/state/CONTEXT.md` y `.agent/state/STATUS.md`, y avanza al siguiente agente.
   - Si fallan (❌): reenvía la lista de errores al mismo agente.
6. Si un gate falla **2 veces** con el mismo agente o aparece un blocker, **DETENTE** y reporta al usuario en `.agent/state/CONTEXT.md` (§ Blockers).
7. Al cerrar el Agente 05 del sprint activo, detente, presenta los **Checks Humanos** pendientes y sugiere el mensaje de Conventional Commit para que el usuario haga `git commit` manualmente.