# REPORT — Agente 02: Frontend / PWA (Mini-Sprint S2.5)

## Metadatos
- Estado: ✅ Completado
- Sprint: S2.5 — Rediseño UI AulaClara (Modo Claro Exclusivo)

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/app/layout.tsx` | modificado | Carga `Red_Hat_Display` (600, 700), `Commissioner` (400, 500, 600) y `Source_Code_Pro` (500, 600) vía `next/font/google`, aplica sus variables CSS en `<html lang="es">`, conserva configuración PWA (`manifest`, `appleWebApp`, `icons`, `PwaRegister`, `viewport.themeColor: '#3B82F6'`) y actualiza el título a `"Aula Clara — Gestión Docente"`. |
| `src/app/globals.css` | modificado | Define `@import "tailwindcss";` y `@theme` exclusivamente en modo claro con tokens de marca, semánticos, paletas pastel (`subject-sci*`, `subject-math*`), `--color-light-*`, espaciados, radios, tipografías y transiciones, más `@layer base` y `prefers-reduced-motion`. Sin `@custom-variant dark` ni `--color-dark-*`. |
| `src/shared/ui/AulaIcons.tsx` | creado | Iconos SVG nítidos (`school`, `home`, `layers`, `person`, `panel_close`, `panel_open`, `cloud_done`, `cloud_upload`, `arrow_back`, `search`, `edit_note`, `mic`, `mic_off`, `check_circle`, `check`, `close`, `logout`, `groups`, `verified`, `add`, `eye`, `eye_off`) sin imports externos ni Supabase. |
| `src/shared/ui/DocenteAvatar.tsx` | creado | Avatar circular con iniciales derivadas del `nombre` o `email` real de la docente (cero fotos estáticas). |
| `src/shared/ui/SyncStatusBadge.tsx` | modificado | Rediseñado con tokens AulaClara (`bg-sync-green-bg text-on-sync-green-bg` / `bg-pending-amber-bg text-on-pending-amber-bg`) e iconos `cloud_done` / `cloud_upload`, conservando props `pendingCount`/`onOnlineFlush` y eventos `gd:offline-queue-count`, `online` y `gd:offline-queue-flush`. |
| `src/shared/ui/Sidebar.tsx` | creado | Barra lateral colapsable (`w-60` / `w-20`) en `md+` con marca `"Aula Clara"`, 3 destinos reales vía `<Link>` + `usePathname()` (`/` Inicio, `/gestion` Gestión, `/cuenta` Cuenta) y pie con `<DocenteAvatar />` y correo real enlazando a `/cuenta`. |
| `src/shared/ui/BottomNav.tsx` | creado | Navegación fija inferior en móvil (`md:hidden`, `grid-cols-3`, `min-h-14`) con los 3 destinos reales (`Inicio`, `Gestión`, `Cuenta`). |
| `src/shared/ui/DashboardShell.tsx` | creado | Shell responsivo del dashboard que coordina `Sidebar`, `BottomNav` y expone `useSidebarCollapsed()`. |
| `src/app/(dashboard)/layout.tsx` | modificado | Valida sesión en servidor con `createClient()` + `supabase.auth.getUser()` (redirige a `/login` si `!user`), renderiza `<OfflineQueueBridge />` y `<DashboardShell docenteEmail={user.email ?? ''}>`. |
| `src/app/(dashboard)/actions.ts` | modificado | Agrega `revalidatePath('/gestion')` y `revalidatePath('/cuenta')` junto a `revalidatePath('/')` en las mutaciones de grupos, materias y estudiantes. |
| `src/app/(dashboard)/page.tsx` | modificado | Pasa `initialResumen`, `docenteEmail` y `fechaOperativa` (`obtenerFechaAulaHoy()`) a `ConsolaDashboardClient`. |
| `src/features/carga-academica/components/TarjetaCargaAcademica.tsx` | modificado | Tarjeta pastel táctil (`<Link href="/clase/...">`) mapeando `color_hex` a paletas pastel de alto contraste, insignia monoespaciada del grado (`font-mono`), icono `cloud_done`, nombre de materia y conteo `tabular-nums`. |
| `src/features/carga-academica/components/EstadoVacioOnboarding.tsx` | modificado | Estado vacío en tokens AulaClara con enlace directo a `/gestion?tab=...`. |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | modificado | Vista Inicio enfocada en cabecera con fecha real (`formatearFechaAulaLegible`), saludo `"Hola, Profe"`, `<SyncStatusBadge />`, `<DocenteAvatar />` móvil hacia `/cuenta`, cuadrícula 2×2 `"Tus grupos de hoy · Toca para pasar lista"` y enlace hacia `/gestion`. |
| `src/app/(dashboard)/gestion/page.tsx` | creado | Ruta dedicada `/gestion` con lectura `await searchParams` (`?tab=grupos\|estudiantes\|materias`), validación `getUser()` y carga de resumen. |
| `src/features/carga-academica/components/GestionAulaClient.tsx` | creado | Contenedor de pestañas (`grupos`, `estudiantes`, `materias`) usando patrón de clave derivada en render (`initialTab !== prevInitialTab`) sin `setState` en `useEffect`. |
| `src/features/carga-academica/components/GestorGruposPanel.tsx` | modificado | Rediseñado con tokens claros AulaClara y tipografía `Red Hat Display` / `Commissioner` / `Source Code Pro`. |
| `src/features/carga-academica/components/PegadoInteligenteEstudiantes.tsx` | modificado | Rediseñado con tokens claros AulaClara y numeración monoespaciada de 2 dígitos (`#01`, `#02`) en `font-mono`. |
| `src/features/carga-academica/components/GestorMateriasPanel.tsx` | modificado | Rediseñado con tokens claros AulaClara y selector de color. |
| `src/app/(dashboard)/cuenta/page.tsx` | creado | Ruta dedicada `/cuenta` que valida `getUser()` y carga conteos reales de grupos, materias activas y estudiantes. |
| `src/app/(dashboard)/cuenta/CuentaDocenteView.tsx` | creado | Perfil docente con `<DocenteAvatar />`, correo real, badge `"Cuenta verificada"`, resumen con `<Link href="/gestion">Administrar</Link>`, `<SyncStatusBadge />`, `<SyncManualButton />`, fila informativa `"Modo claro AulaClara"` y `<LogoutButton />`. |
| `src/app/(dashboard)/cuenta/SyncManualButton.tsx` | creado | Botón `"Sincronizar ahora"` que despacha `gd:offline-queue-flush` y escucha `gd:offline-queue-flushed`. |
| `src/app/(dashboard)/LogoutButton.tsx` | modificado | Rediseñado en `bg-absent-red-bg text-on-absent-red-bg` con modal de confirmación accesible conservando `await offlineQueue.clear()`, limpieza `gd_*` y `signOutAction()`. |
| `src/app/(dashboard)/clase/[asignacionId]/page.tsx` | modificado | Carga además las materias activas del docente (`obtenerResumenDashboard()` filtrado a `c.activa`) y las pasa a `SalonClaseBridge`. |
| `src/app/(dashboard)/clase/[asignacionId]/SalonClaseBridge.tsx` | modificado | Pasa `materiasActivas` a `VistaSalonClase`, manteniendo el respaldo completo en `offlineQueue`. |
| `src/features/asistencia/components/types.ts` | modificado | Agrega tipo `MateriaActivaChip`. |
| `src/features/asistencia/components/VistaSalonClase.tsx` | modificado | Cabecera sticky con botón volver (`/`), selector compacto de fecha y `<SyncStatusBadge />`, chips horizontales entre materias activas, barra de resumen en vivo + `"+ Nota rápida"`, buscador en cliente sin tildes/por número de lista, guardado inmediato al tocar estado de estudiante y barra inferior fija sobre `BottomNav` adaptada al `Sidebar`. |
| `src/features/asistencia/components/FilaEstudianteAsistencia.tsx` | modificado | Número de lista monoespaciado de 2 dígitos (`01`, `02`), nombre sin foto, botón `edit_note`, 4 botones en fila (`Presente`, `Ausente`, `Tardanza`, `Excusa`) y campo compacto de excusa. |
| `src/features/observador/components/ObservacionRapidaSheet.tsx` | modificado | Modal limpio con selector/cambio de estudiante del grupo (`#01`), 5 categorías en chips, `<textarea>` con botón flotante `"Dictar"` / `"Detener"` vía Web Speech API (`es-CO`, SSR-safe), validación `ObservacionSchema.safeParse()`. |
| `src/features/observador/components/ListaObservacionesDia.tsx` | modificado | Feed limpio con tokens AulaClara, número `#01` monoespaciado, hora en `America/Bogota` y anulación lógica validada con `AnularObservacionSchema.safeParse()`. |
| `src/app/(auth)/login/page.tsx` | modificado | Identidad AulaClara en modo claro con icono `school` sobre `bg-brand-blue` y tarjeta `bg-light-surface-container-low`. |
| `src/features/auth/components/LoginForm.tsx` | modificado | Inputs y controles claros AulaClara (`min-h-12`), toggle `eye`/`eye_off`, validación `LoginSchema.safeParse()` intacta. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores de TypeScript. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, sin errores ni advertencias. |
| `npx vitest run` | ✅ | Exit code `0`; `9` archivos de prueba y `104/104` tests aprobados. |
| `npm run build` (sandbox) | ⚠️ | Falló por red bloqueada en sandbox al descargar Google Fonts (`fonts.googleapis.com`). |
| `npm run build` (`BypassSandbox: true`) | ✅ | Exit code `0`; compilado con Turbopack y rutas `/`, `/_not-found`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login` generadas. |
| `Select-String` en `src/` | ✅ | `0` coincidencias de `dark:*`, `--color-dark-*`, `@custom-variant dark`, `referencia-diseno`, `toISOString().slice(0, 10)` y `0` imports de `supabase` en `src/features/*/components/` y `src/shared/ui/`. |

## Checks del Gate
- [x] Tipografías Google Fonts (`Red_Hat_Display`, `Commissioner`, `Source_Code_Pro`) y `@theme` exclusivamente claro.
- [x] Primitivas en `src/shared/ui/` (`AulaIcons`, `DocenteAvatar`, `SyncStatusBadge`, `Sidebar`, `BottomNav`, `DashboardShell`) sin imports de Supabase.
- [x] Shell de 3 destinos funcionales (`/`, `/gestion`, `/cuenta`) y rediseño completo de `/login` y `/clase/[asignacionId]`.
- [x] Cero datos mock, cero `AulaClaraContext`, cero fotos estáticas, cero `dark:*`, cero `setState` síncrono en `useEffect`.
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (104/104) y `npm run build` en verde tras la última edición.

## Blockers / Hallazgos
- Ninguno.
