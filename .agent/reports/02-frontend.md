# REPORT — Agente 02: Frontend / PWA (Sprint S5)

## Metadatos
- Estado: ✅ Completado
- Sprint: S5 — Ajuste Vercel `4 MB` en API/UI de guías, hook SSR-safe de conexión (`useEstadoConexion`), icono `sparkles` y asistentes opcionales de IA con flujo Human-in-the-Loop en `/planeacion` y `/pendientes`.

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/app/api/planeacion/guias/route.ts` | modificado | Actualiza el mensaje de límite excedido de `5 MB` a `'El archivo supera el tamaño máximo permitido de 4 MB.'`. |
| `src/shared/ui/AulaIcons.tsx` | modificado | Agrega `'sparkles'` a `AulaIconName` y su `<svg>` limpio en el `switch (name)`. |
| `src/shared/ui/useEstadoConexion.ts` | creado | Hook `'use client'` sin imports de Supabase; inicializa estado en `true` (SSR-safe sin hydration mismatch) y en `useEffect` lee `navigator.onLine` y escucha eventos `online` / `offline` con cleanup limpio. |
| `src/features/planeacion/components/types.ts` | modificado | Añade `justificacion_ia: string \| null` a `PlaneacionItem` y `PlaneacionGuardadaData`, `justificacion_ia?: string \| null` a `CrearPlaneacionPayload` y `generarJustificacionIa` a `PlaneacionAcciones`. |
| `src/app/(dashboard)/planeacion/page.tsx` | modificado | Incluye `justificacion_ia: item.justificacion_ia ?? null` al construir `initialPlaneaciones`. |
| `src/app/(dashboard)/planeacion/actions.ts` | modificado | Incluye `justificacion_ia` en respuestas de `crearPlaneacionAction` y `actualizarPlaneacionAction`, y agrega `generarJustificacionIaAction` validada con `GenerarJustificacionIaSchema`, `getClienteAutenticado()` (`auth.getUser()`), `createPlaneacionService(supabase).generarJustificacionIa(...)` y `toSafeUserMessage(...)`, sin `revalidatePath` ni escritura en BD. |
| `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` | modificado | Conecta `generarJustificacionIa: generarJustificacionIaAction` en `acciones`. |
| `src/features/planeacion/components/TarjetaPlaneacion.tsx` | modificado | Actualiza mensaje y `title` de límite de guía a `4 MB`, y renderiza el bloque AulaClara `"Justificación pedagógica"` cuando `planeacion.justificacion_ia` tiene contenido. |
| `src/features/planeacion/components/FormularioPlaneacionModal.tsx` | modificado | Usa `useEstadoConexion()`, añade campo editable `"Justificación pedagógica (opcional)"` con contador `font-mono tabular-nums` (`/2500`), botón táctil `min-h-12` `"Generar justificación con IA"` (icono `sparkles`, estado `"Generando..."`, deshabilitado offline o con tema `< 3` caracteres), aviso offline, manejo de error limpio y envío explícito de `justificacion_ia` solo al guardar el formulario. |
| `src/features/planeacion/components/PlaneacionView.tsx` | modificado | Conecta `onGenerarJustificacionIa={acciones.generarJustificacionIa}` en `<FormularioPlaneacionModal />`. |
| `src/features/observador/components/types.ts` | modificado | Añade `sugerirDetalleFormalIa` a `BandejaPcAcciones`. |
| `src/app/(dashboard)/pendientes/actions.ts` | modificado | Agrega `sugerirDetalleFormalIaAction` validada con `SugerirDetalleFormalIaSchema`, `getClienteAutenticado()` (`auth.getUser()`), `createObservadorService(supabase).sugerirDetalleFormalConIa(...)` y `toSafeUserMessage(...)`, sin mutar BD ni llamar `revalidatePath`. |
| `src/app/(dashboard)/pendientes/page.tsx` | modificado | Pasa `sugerirDetalleFormalIa: sugerirDetalleFormalIaAction` en `acciones`. |
| `src/features/observador/components/BandejaRevisionPcView.tsx` | modificado | Usa `useEstadoConexion()` en `TarjetaRevisionPc`, incorpora botón táctil `min-h-[44px]` `"Mejorar redacción con IA"` (icono `sparkles`, estado `"Mejorando con IA..."`, deshabilitado cuando `!enLinea \|\| ocupado \|\| generandoIa`), rellena `detalleFormal` tras revisión humana y muestra aviso discreto Human-in-the-Loop y aviso offline. |

## Flujo Human-in-the-Loop y Seguridad
- **En `/planeacion` (`FormularioPlaneacionModal.tsx`):** `"Generar justificación con IA"` invoca `generarJustificacionIaAction`, rellena únicamente el estado local editable `justificacionIa` y muestra un aviso para revisión docente; nunca guarda ni cierra el modal automáticamente.
- **En `/pendientes` (`BandejaRevisionPcView.tsx`):** `"Mejorar redacción con IA"` invoca `sugerirDetalleFormalIaAction`, rellena el estado local `detalleFormal` y muestra el aviso `"Borrador sugerido por IA. Revisa, ajusta si es necesario y confirma manualmente antes de guardar."`; nunca ejecuta `revisarObservacionPc` ni marca `revisada_en_pc = true` automáticamente.
- **Aislamiento y modo claro exclusivo:** `0` imports de `@/shared/supabase/*` o `@supabase/*` en componentes `'use client'` S5, `0` usos de `GEMINI_API_KEY` o `NEXT_PUBLIC_GEMINI` en UI, `0` clases `dark:*` y `0` menciones a `5 MB`.

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores de tipos. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, sin errores ni advertencias. |
| `npm run build` (`BypassSandbox: false`) | ⚠️ Bloqueado por red sandbox | Falló en Turbopack al descargar fuentes de Google (`fonts.googleapis.com` para `Commissioner`, `Red Hat Display` y `Source Code Pro`). |
| `npm run build` (`BypassSandbox: true`) | ✅ | Exit code `0`; Next.js 16.5.0 (Turbopack) compiló `/`, `/_not-found`, `/api/planeacion/guias`, `/auditoria`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login`, `/pendientes` y `/planeacion`. |
| Barrido `Select-String` en `src/` (excl. `*.test.ts`) | ✅ | `0` ocurrencias de `5 MB`, `dark:`, `--color-dark-`, `@custom-variant dark`, `getPublicUrl`, `NEXT_PUBLIC_GEMINI`, `SERVICE_ROLE_KEY`, `getSession()`, `toISOString().slice(0, 10)`; `GEMINI_API_KEY` únicamente en `src/shared/ai/geminiClient.ts` (línea 68); `0` imports de Supabase en componentes `'use client'` S5. |

## Checks del Gate
- [x] `next.config.ts`, `package.json`, `src/shared/ai/*`, repositorios, servicios, esquemas Zod, `src/shared/supabase/*`, `supabase/*`, `.env*` y `*.test.ts` intactos.
- [x] Modo claro exclusivo AulaClara y ergonomía táctil (`min-h-12` / `min-h-[44px]`).
- [x] Server Actions protegidas con Zod + `supabase.auth.getUser()` + `toSafeUserMessage`.
- [x] Human-in-the-Loop estricto en ambos asistentes de IA.
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` ejecutados y en verde tras la última edición de código.
