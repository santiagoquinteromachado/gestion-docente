# REPORT — Agente 03: Security / RLS Auditor (Sprint S6)

## Metadatos
- Estado: ✅ Completado
- Sprint: S6

## Archivos auditados (solo lectura sobre `src/`, `supabase/`, `next.config.ts`, `package.json`)
| Ruta | Alcance S6 | Notas |
|---|---|---|
| `supabase/calificaciones_migration.sql` | Auditado | Migración idempotente para `configuracion_academica`, `actividades_evaluativas` y `calificaciones` con `IF NOT EXISTS`, restricciones `CHECK`, `UNIQUE(actividad_id, estudiante_id)`, índices, RLS habilitado, políticas `DROP POLICY IF EXISTS` + `CREATE POLICY ... FOR ALL TO authenticated USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id)` y `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated`. |
| `supabase/schema.sql` / `supabase/storage_policies.sql` | Intactos | Verificado vía `git status --short` y `git diff --stat` sin modificaciones. |
| `src/shared/ui/BottomNav.tsx` / `next.config.ts` / `package.json` | Intactos | Verificado vía `git status --short` y `git diff --stat` sin modificaciones. |
| `src/shared/supabase/types.ts` | Auditado | Definiciones tipadas para `configuracion_academica`, `actividades_evaluativas` y `calificaciones` alineadas con la migración SQL. |
| `src/features/calificaciones/schemas/calificaciones.schema.ts` | Auditado | Contratos Zod estrictos (`CantidadPeriodosSchema`, `PeriodoNumeroSchema`, `NotaSchema`, `PorcentajeActividadSchema`, `ConfiguracionAcademicaSchema`, `CrearActividadSchema`, `ActualizarActividadSchema`, `EliminarActividadSchema`, `RegistrarCalificacionSchema`, `RegistrarCalificacionesLoteSchema`, `EliminarCalificacionSchema`, `ConsultarPlanillaPeriodoSchema`), sin aceptar `docente_id` desde cliente. |
| `src/features/calificaciones/repositories/calificaciones.repository.ts` | Auditado | Todas las consultas, actualizaciones y eliminaciones filtran por `.eq('docente_id', docenteId)`; `actualizarActividad` omite `'id' | 'docente_id'` en el payload; inyección de `SupabaseClient<Database>`. |
| `src/features/calificaciones/services/calificaciones.service.ts` | Auditado | Aplica `requireDocenteId(supabase)` (`auth.getUser()`), `parseOrThrow`, validación de periodo contra `cantidad_periodos`, tope de `100%` en crear/actualizar actividad, pertenencia del estudiante al `grupo_id` activo de la asignación en `registrarCalificacion` y `registrarCalificacionesLote`, verificación de actividad propia en `eliminarCalificacion` y manejo seguro cuando las tablas aún no están migradas (`42P01`/`PGRST205`). |
| `src/features/calificaciones/services/calculoNotas.ts` | Auditado | Aritmética entera en centésimas (`CIEN_EN_CENTESIMAS = 10_000`) en `validarTopePorcentaje` y cálculos ponderados sin efectos secundarios. |
| `src/features/calificaciones/services/csvNotas.ts` | Auditado | Reutiliza `generarCsvSeguro` (`src/features/auditoria/services/csvExport.ts`) con BOM UTF-8 (`\uFEFF`), terminador `\r\n`, escape RFC 4180 y neutralización anti CSV/Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`); genera nombres de archivo ASCII seguros. |
| `src/app/(dashboard)/cuenta/actions.ts` | Auditado | `guardarConfiguracionAcademicaAction` valida con `ConfiguracionAcademicaSchema.safeParse`, verifica `supabase.auth.getUser()` y sanea errores con `toSafeUserMessage`. |
| `src/app/(dashboard)/cuenta/page.tsx` | Auditado | Server Component autenticado con `supabase.auth.getUser()` y redirección a `/login`. |
| `src/app/(dashboard)/cuenta/ConfiguracionAcademicaCard.tsx` | Auditado | `'use client'` sin imports de Supabase; valida con `ConfiguracionAcademicaSchema.safeParse` antes de invocar `onGuardar`. |
| `src/app/(dashboard)/clase/[asignacionId]/actions.ts` | Auditado | Las 7 acciones nuevas S6 validan con Zod `safeParse`, exigen sesión vía `getClienteAutenticado()` (`supabase.auth.getUser()`) y devuelven errores saneados mediante `toSafeUserMessage`. |
| `src/app/(dashboard)/clase/[asignacionId]/page.tsx` | Auditado | Server Component autenticado con `supabase.auth.getUser()` y fallback seguro si la migración S6 aún no se ejecuta en Supabase Cloud. |
| `src/app/(dashboard)/clase/[asignacionId]/SalonClaseBridge.tsx` | Auditado | `'use client'` sin imports de Supabase; conecta Server Actions de calificaciones hacia `VistaSalonClase`. |
| `src/features/calificaciones/components/ModalActividadEvaluativa.tsx` | Auditado | `'use client'` sin imports de Supabase; validación Zod en cliente, control de tope `100%` y diseño AulaClara modo claro. |
| `src/features/calificaciones/components/PlanillaCalificacionesView.tsx` | Auditado | `'use client'` sin imports de Supabase; guarda SSR `typeof window === 'undefined'` en `handleExportarCsv`, validación con `NotaSchema.safeParse` y diseño AulaClara modo claro. |
| `src/features/asistencia/components/VistaSalonClase.tsx` | Auditado | `'use client'` sin imports de Supabase; integra pestaña `Calificaciones` manteniendo aislamiento de capas. |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | Auditado | `'use client'` sin imports de Supabase; pasa `resumenCalificacionesPorAsignacion` a `TarjetaCargaAcademica`. |
| `src/features/carga-academica/components/TarjetaCargaAcademica.tsx` | Auditado | Sin imports de Supabase; renderiza indicador compacto de calificaciones con tokens AulaClara. |

## Hallazgos por severidad

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| — | — | Ningún hallazgo de seguridad de severidad ALTA, MEDIA o BAJA en Sprint S6. | Ninguna requerida. |

**Resumen de conteo actual:**
- **ALTA:** `0`
- **MEDIA:** `0`
- **BAJA:** `0`

## Checklist completo de verificaciones S6

### 1. Migración SQL idempotente (`supabase/calificaciones_migration.sql`)
- [x] `CREATE EXTENSION IF NOT EXISTS "uuid-ossp";` (`línea 7`).
- [x] `CREATE TABLE IF NOT EXISTS` en `public.configuracion_academica` (`líneas 10-15`), `public.actividades_evaluativas` (`líneas 18-27`) y `public.calificaciones` (`líneas 30-38`).
- [x] `CREATE INDEX IF NOT EXISTS` en los 3 índices de rendimiento (`líneas 41-48`).
- [x] `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` en las 3 tablas (`líneas 51-53`).
- [x] `DROP POLICY IF EXISTS` + `CREATE POLICY ... FOR ALL TO authenticated USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id)` en las 3 tablas (`líneas 55-77`).
- [x] `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ... TO authenticated;` en las 3 tablas (`líneas 80-82`).
- [x] Restricciones de dominio verificadas: `cantidad_periodos IN (3, 4)` (`línea 12`), `nota_aprobatoria >= 1.0 AND nota_aprobatoria <= 5.0` (`línea 13`), `periodo BETWEEN 1 AND 4` (`línea 22`), `porcentaje > 0 AND porcentaje <= 100` (`línea 24`), `nota >= 1.0 AND nota <= 5.0` (`línea 35`) y `UNIQUE(actividad_id, estudiante_id)` (`línea 37`).

### 2. Defensa en profundidad e integridad de dominio
- [x] `requireDocenteId(supabase)` (`supabase.auth.getUser()`) invocado en todos los métodos públicos de `calificaciones.service.ts` (`líneas 158, 166, 198, 260, 307, 357, 373, 420, 477, 498`).
- [x] Filtro `.eq('docente_id', docenteId)` verificado en todas las lecturas, actualizaciones y eliminaciones de `calificaciones.repository.ts` (`líneas 57, 85, 106, 129, 158, 171, 187, 231`); inserciones/upserts reciben `docente_id: docenteId` exclusivamente desde el servicio (`calificaciones.service.ts:170, 288, 402, 457`).
- [x] Validación de tope `100%` verificada en `crearActividadEvaluativa` (`calificaciones.service.ts:279-285`) y `actualizarActividadEvaluativa` (`calificaciones.service.ts:329-339`, excluyendo `datos.id` mediante `validarTopePorcentaje`), además de bloqueo cuando `datos.periodo > config.cantidad_periodos` (`líneas 265-270, 315-320`).
- [x] Validación de pertenencia del estudiante al `grupo_id` activo de la `asignacion_id` de la actividad verificada en `registrarCalificacion` (`calificaciones.service.ts:375-398`, `FORBIDDEN`) y `registrarCalificacionesLote` (`calificaciones.service.ts:422-447`, `FORBIDDEN`).
- [x] Consistencia multi-tenant en `eliminarCalificacion` (`calificaciones.service.ts:475-493`): valida `EliminarCalificacionSchema`, `requireDocenteId`, `assertActividadDelDocente` y ejecuta `repo.eliminarCalificacion` filtrando por `docente_id`, `actividad_id` y `estudiante_id`.

### 3. Exportación CSV segura (`csvNotas.ts`)
- [x] `generarCsvPlanillaNotas` (`csvNotas.ts:53-96`) reutiliza `generarCsvSeguro` (`src/features/auditoria/services/csvExport.ts:121-128`).
- [x] Verificado en `csvExport.ts`: `UTF8_BOM = '\uFEFF'` (`línea 10`), terminador `\r\n` (`línea 127`), escape RFC 4180 para `,`, `"`, `\r`, `\n` (`líneas 13, 111-113`) y neutralización anti CSV/Formula Injection `FORMULA_INJECTION_REGEX = /^(?:[=+\-@\t\r]|\s+[=+\-@])/` (`líneas 12, 96-102`).
- [x] `construirNombreArchivoCsvNotas` (`csvNotas.ts:101-111`) normaliza slugs a ASCII `[a-z0-9-]` en minúsculas con sufijo seguro `-p${periodoSeguro}.csv`.

### 4. Saneamiento de errores en Server Actions
- [x] `src/app/(dashboard)/cuenta/actions.ts` (`guardarConfiguracionAcademicaAction`, `líneas 22-69`): valida con `ConfiguracionAcademicaSchema.safeParse`, autentica con `supabase.auth.getUser()` y sanea excepciones con `toSafeUserMessage`.
- [x] `src/app/(dashboard)/clase/[asignacionId]/actions.ts` (`líneas 285-632`): `obtenerPlanillaPeriodoAction`, `crearActividadEvaluativaAction`, `actualizarActividadEvaluativaAction`, `eliminarActividadEvaluativaAction`, `registrarCalificacionAction`, `registrarCalificacionesLoteAction` y `eliminarCalificacionAction` validan con sus respectivos esquemas Zod `safeParse`, verifican sesión mediante `getClienteAutenticado()` (`supabase.auth.getUser()`) y retornan mensajes saneados con `toSafeUserMessage`.

### 5. Aislamiento UI y estética AulaClara
- [x] `0` imports de `@supabase/`, `shared/supabase`, `supabase.auth` o `createClient` en `ConfiguracionAcademicaCard.tsx`, `ModalActividadEvaluativa.tsx`, `PlanillaCalificacionesView.tsx`, `SalonClaseBridge.tsx`, `VistaSalonClase.tsx`, `ConsolaDashboardClient.tsx` y `TarjetaCargaAcademica.tsx` (y en todo componente `'use client'` de S6 y `src/shared/ui`).
- [x] Confirmado vía `git status --short` y `git diff --stat` que `src/shared/ui/BottomNav.tsx`, `next.config.ts`, `package.json`, `supabase/schema.sql` y `supabase/storage_policies.sql` permanecen intactos.

### 6. Barridos PowerShell en `src/`
- [x] `0` usos en código de producción `src/` (excluyendo `*.test.*`) de `SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`, `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `: any` y `as any`.

## Salida exacta de los barridos ejecutados

### 1. Aislamiento UI S6 e integridad de archivos protegidos
Comandos:
```powershell
$s6UiFiles = @(
  "src\app\(dashboard)\cuenta\ConfiguracionAcademicaCard.tsx",
  "src\features\calificaciones\components\ModalActividadEvaluativa.tsx",
  "src\features\calificaciones\components\PlanillaCalificacionesView.tsx",
  "src\app\(dashboard)\clase\[asignacionId]\SalonClaseBridge.tsx",
  "src\features\asistencia\components\VistaSalonClase.tsx",
  "src\features\carga-academica\components\ConsolaDashboardClient.tsx",
  "src\features\carga-academica\components\TarjetaCargaAcademica.tsx"
);
Write-Output "=== IMPORTS SUPABASE EN COMPONENTES S6 ===";
$s6UiFiles | ForEach-Object { Select-String -Path $_ -Pattern "@supabase/|shared/supabase|supabase\.auth|createClient" } | Format-Table Path, LineNumber, Line -AutoSize;
Write-Output "=== INTEGRIDAD ARCHIVOS PROTEGIDOS ===";
git status --short -- src/shared/ui/BottomNav.tsx next.config.ts package.json supabase/schema.sql supabase/storage_policies.sql
```
Salida exacta (exit code `0`):
```text
=== IMPORTS SUPABASE EN COMPONENTES S6 ===
=== INTEGRIDAD ARCHIVOS PROTEGIDOS ===
```
*(0 coincidencias y 0 archivos modificados; confirmado igualmente con `git diff --stat -- src/shared/ui/BottomNav.tsx next.config.ts package.json supabase/schema.sql supabase/storage_policies.sql`, salida vacía, exit code `0`).*

### 2. Barrido de patrones prohibidos y peligrosos en `src/` (todos los archivos y código de producción)
Comandos:
```powershell
$pattern = "SERVICE_ROLE_KEY|sb_secret_|getPublicUrl|getSession\s*\(|toISOString\(\)\.slice\(0,\s*10\)|(?<![A-Za-z0-9_-])dark:|--color-dark-|@custom-variant\s+dark|\.env\.local|dangerouslySetInnerHTML|\binnerHTML\b|\beval\s*\(|:\s*any\b|\bas\s+any\b";
Write-Output "=== BARRIDO COMPLETO SRC (ALL FILES) ===";
Get-ChildItem -Path src -Recurse -File | Select-String -Pattern $pattern | Format-Table Path, LineNumber, Line -AutoSize;
Write-Output "=== BARRIDO PRODUCCION SRC (EXCLUYENDO *.test.*) ===";
Get-ChildItem -Path src -Recurse -File | Where-Object { $_.Name -notmatch "\.test\." } | Select-String -Pattern $pattern | Format-Table Path, LineNumber, Line -AutoSize
```
Salida exacta (exit code `0`):
```text
=== BARRIDO COMPLETO SRC (ALL FILES) ===

Path                                                                               LineNumber Line                     
----                                                                               ---------- ----                     
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        520       const getPublicU...
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        544             getPublicU...
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        561       expect(getPublic...


=== BARRIDO PRODUCCION SRC (EXCLUYENDO *.test.*) ===
```

### 3. Barrido adicional en todos los componentes `'use client'` S6 y `src/shared/ui`
Comando:
```powershell
Get-ChildItem -Path "src\features\calificaciones", "src\app\(dashboard)\cuenta", "src\app\(dashboard)\clase", "src\features\asistencia\components", "src\features\carga-academica\components", "src\shared\ui" -Recurse -File | Where-Object { (Get-Content -LiteralPath $_.FullName -First 5) -match "'use client'" } | Select-String -Pattern "@supabase/|shared/supabase" | Format-Table Path, LineNumber, Line -AutoSize
```
Salida exacta (exit code `0`): `0` coincidencias (salida vacía).

## Próximo paso
- Proceder con Fase 4 (`04-testing`) para cubrir pruebas unitarias y de validación de dominio S6 (`calculoNotas`, `csvNotas`, esquemas Zod de `calificaciones`, `calificaciones.service` y `ConfiguracionAcademicaCard` / `PlanillaCalificacionesView`).
