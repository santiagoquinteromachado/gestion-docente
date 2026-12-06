# REPORT — Agente 02: Frontend / PWA (Sprint S3)

## Metadatos
- Estado: ✅ Completado
- Sprint: S3 — Bandeja de revisión PC (`/pendientes`), Panel de pendientes en Inicio y Planeación de clases (`/planeacion`)

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/app/(dashboard)/actions.ts` | modificado | Adopta `toSafeUserMessage(error, fallback)` desde `@/shared/errors/DomainError` en lugar de exponer `error.message` técnico en todas las Server Actions (`crearGrupoAction`, `crearCargaAction`, `cambiarEstadoCargaAction`, `importarEstudiantesAction`, `obtenerEstudiantesGrupoAction`). |
| `src/app/(dashboard)/clase/[asignacionId]/actions.ts` | modificado | Adopta `toSafeUserMessage(error, fallback)` desde `@/shared/errors/DomainError` y agrega `revalidatePath('/pendientes')` y `revalidatePath('/')` al crear o anular observaciones rápidas. |
| `src/shared/ui/AulaIcons.tsx` | modificado | Agrega los iconos SVG `calendar`, `inbox`, `trash`, `link`, `external_link` y `pencil` a `AulaIconName`. |
| `src/shared/ui/Sidebar.tsx` | modificado | Actualiza `NAV_DESTINATIONS` en escritorio a 5 destinos reales: `Inicio` (`/`), `Pendientes` (`/pendientes`), `Planeación` (`/planeacion`), `Gestión` (`/gestion`) y `Cuenta` (`/cuenta`). |
| `src/shared/ui/BottomNav.tsx` | modificado | Actualiza la barra móvil a `grid-cols-4` (`min-h-14`) con los 4 destinos reales: `Inicio` (activo en `/`, `/clase/*` y `/pendientes`), `Planeación` (`/planeacion`), `Gestión` (`/gestion`) y `Cuenta` (`/cuenta`). |
| `src/features/observador/components/types.ts` | creado | Tipos UI puros (`ObservacionBandejaItem`, `MateriaBandejaItem`, `BandejaPcAcciones`, `AccionBandejaResultado`) sin imports de Supabase. |
| `src/features/observador/components/BandejaPendientesPanel.tsx` | creado | Panel lateral de pendientes AulaClara con badge ámbar (`N por revisar`) o verde (`Al día`), listado de observaciones pendientes (`#01` monoespaciado, categoría, materia/grupo, `nota_rapida`, fecha legible vía `formatearFechaAulaLegible`, enlace `"Formalizar"` hacia `/pendientes?seleccionar=<id>`), enlace `"Abrir bandeja completa"` y estado vacío verde amigable. |
| `src/app/(dashboard)/page.tsx` | modificado | Carga en paralelo `obtenerResumenDashboard()` y `createObservadorService(supabase).obtenerBandejaObservaciones({ solo_pendientes: true })`, mapea `ObservacionBandejaItem[]` y pasa `observacionesPendientes` y `totalPendientes` a `ConsolaDashboardClient`. |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | modificado | Implementa diseño de 2 columnas en escritorio (`lg:flex` + panel lateral `w-[360px] xl:w-[400px]` con `<BandejaPendientesPanel />`) y tarjeta/acceso directo visible en móvil/tablet (`lg:hidden`) hacia `/pendientes` con el conteo real. |
| `src/app/(dashboard)/pendientes/actions.ts` | creado | Server Actions `'use server'` (`revisarObservacionPcAction`, `anularObservacionBandejaAction`) validadas con `RevisarObservacionPcSchema.safeParse()` y `AnularObservacionSchema.safeParse()`, con `revalidatePath('/pendientes')`, `revalidatePath('/')` y `toSafeUserMessage`. |
| `src/features/observador/components/BandejaRevisionPcView.tsx` | creado | Vista `'use client'` con pestañas `"Por revisar (N)"` y `"Formalizadas (M)"`, filtro por materia y categoría, buscador de texto insensible a tildes, tarjetas `TarjetaRevisionPc` con botón `"Copiar nota rápida al detalle"`, `<textarea>` validado en vivo con `RevisarObservacionPcSchema.safeParse()`, botones `"Guardar y marcar revisada"` / `"Guardar borrador"` y anulación lógica en línea con `AnularObservacionSchema.safeParse()`. Sin imports de Supabase ni `setState` síncrono en `useEffect`. |
| `src/app/(dashboard)/pendientes/page.tsx` | creado | Valida `supabase.auth.getUser()`, lee `await searchParams` (`seleccionar`), carga en paralelo `obtenerBandejaObservaciones({ solo_pendientes: false })` y `obtenerResumenDashboard()` y renderiza `BandejaRevisionPcView`. |
| `src/features/planeacion/components/types.ts` | creado | Tipos UI puros de planeación (`PlaneacionItem`, `RecursoPlaneacionItem`, `MateriaPlaneacionItem`, `PlaneacionAcciones`) sin imports de Supabase. |
| `src/app/(dashboard)/planeacion/actions.ts` | creado | Server Actions `'use server'` (`crearPlaneacionAction`, `actualizarPlaneacionAction`, `cambiarEjecucionPlaneacionAction`, `eliminarPlaneacionAction`) validadas con esquemas Zod de `planeacion.schema.ts`, `revalidatePath('/planeacion')` y `toSafeUserMessage`. |
| `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` | creado | Puente cliente que respalda `cambiarEjecucionPlaneacion` offline usando `encolarEjecucionPlaneacionOffline` cuando `navigator.onLine === false` o ante error de red (retornando `modoOffline: true`) y escucha `gd:offline-queue-flushed` para `router.refresh()`. |
| `src/features/planeacion/components/TarjetaPlaneacion.tsx` | creado | Tarjeta AulaClara con badge pastel materia/grupo, fecha legible en `America/Bogota`, tema, objetivo pedagógico, enlaces `recursos_urls` con `target="_blank" rel="noopener noreferrer"`, botón táctil `min-h-12` para alternar `ejecutada`, `"Editar"` y `"Eliminar"` con confirmación en línea accesible. |
| `src/features/planeacion/components/FormularioPlaneacionModal.tsx` | creado | Modal para crear/editar planeaciones con selector de materia activa, `fecha_clase`, `tema`, `objetivo_pedagogico`, gestor dinámico de recursos `{ titulo, url }` validado con `RecursoPlaneacionSchema` / `CrearPlaneacionSchema` / `ActualizarPlaneacionSchema` y checkbox `ejecutada`, usando clave derivada en render sin `setState` en `useEffect`. Sin botones ni campos de IA. |
| `src/features/planeacion/components/PlaneacionView.tsx` | creado | Cabecera `"Planeación de clases"`, `<SyncStatusBadge />`, botón primario `"Nueva planeación"`, chips horizontales por materia activa, tabs (`Todas`, `Pendientes`, `Ejecutadas`), buscador instantáneo, cuadrícula de `<TarjetaPlaneacion />` y `<FormularioPlaneacionModal />`. |
| `src/app/(dashboard)/planeacion/page.tsx` | creado | Valida `supabase.auth.getUser()`, carga en paralelo `listarPlaneaciones()` y `obtenerResumenDashboard()` más `obtenerFechaAulaHoy()` y renderiza `<PlaneacionBridge />`. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores de TypeScript. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, sin errores ni advertencias. |
| `npm run build` (`BypassSandbox: false`) | ✅ | Exit code `0`; compilado con Turbopack y rutas `/`, `/_not-found`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login`, `/pendientes` y `/planeacion` generadas. |
| `Select-String` en `src/` | ✅ | `0` coincidencias de `dark:*`, `--color-dark-*`, `@custom-variant dark`, `GEMINI_API_KEY`, `toISOString().slice`, `referencia-diseno` y `0` imports de `@supabase/` o `shared/supabase` en `src/shared/ui` y `src/features/*/components`. |

## Checks del Gate
- [x] `toSafeUserMessage` (`DomainError`) adoptado en todas las Server Actions de `(dashboard)`, `clase/[asignacionId]`, `pendientes` y `planeacion`.
- [x] `Sidebar` (5 destinos) y `BottomNav` (`grid-cols-4`, 4 destinos) actualizados con iconos AulaClara sin imports de Supabase.
- [x] Bandeja de pendientes lateral en escritorio (`lg:flex`) junto a Inicio + acceso directo móvil (`lg:hidden`) y vista dedicada `/pendientes`.
- [x] Nuevo slice `/planeacion` con creación, edición, eliminación con confirmación en línea, enlaces de recursos y toggle `ejecutada` con respaldo `offlineQueue`.
- [x] Cero modo oscuro, cero `GEMINI_API_KEY`, cero `toISOString().slice`, cero datos mock, cero `setState` síncrono en `useEffect`.
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde tras la última edición.

## Blockers / Hallazgos
- Durante `npm run build`, Next.js actualizó automáticamente el formato/exclusiones de `tsconfig.json` (`exclude: ["node_modules"]`). No afecta la compilación ni las pruebas.
