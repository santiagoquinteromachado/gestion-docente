# REPORT — Agente 03: Security / RLS Auditor (Sprint S5)

## Metadatos
- Estado: ✅ Completado
- Sprint: S5

## Archivos auditados (solo lectura sobre `src/`, `supabase/`, `next.config.ts`, `package.json`)
| Ruta | Alcance S5 | Notas |
|---|---|---|
| `supabase/schema.sql` | Intacto | 6 tablas con RLS `auth.uid() = docente_id` verificadas sin cambios (`grupos`, `estudiantes`, `carga_academica`, `asistencias`, `observaciones`, `planeaciones`). |
| `supabase/storage_policies.sql` | Intacto | Buckets privados `'guias'` y `'evidencias'` y políticas idempotentes sin cambios. |
| `next.config.ts` / `package.json` | Intactos | Sin cambios en configuración ni dependencias externas. |
| `src/shared/ai/geminiClient.ts` | Auditado | Cliente REST server-only con guarda `typeof window !== 'undefined'`, `GEMINI_API_KEY` en header `x-goog-api-key`, `AbortSignal.timeout(15000)`, validación Zod `GeminiGenerateContentResponseSchema.safeParse` y errores saneados con `DomainError`. |
| `src/shared/ai/sanitizarPiiEstudiante.ts` | Auditado | Redacción PII de menores: correos, documentos explícitos, teléfonos de 7–15 dígitos (preservando fechas `YYYY-MM-DD`) y nombres/alias completos y por tokens insensibles a tildes/diacríticos con fronteras Unicode y colapso de marcador. |
| `src/features/planeacion/schemas/planeacion.schema.ts` | Auditado | `MAX_TAMANO_GUIA_BYTES = 4 * 1024 * 1024` (4 MB), mensaje de error actualizado a `4 MB`, `GenerarJustificacionIaSchema`. |
| `src/features/planeacion/services/guiasStorage.ts` | Auditado | `validarArchivoGuia` valida `MAX_TAMANO_GUIA_BYTES` (`4 MB`). |
| `src/features/planeacion/services/planeacion.service.ts` | Auditado | `subirGuiaPlaneacion` valida `4 MB`; `generarJustificacionIa` usa `requireDocenteId`, `cargaRepo.findByIdWithGrupo(datos.asignacion_id, docenteId)` y Human-in-the-Loop estricto (solo lectura). |
| `src/features/carga-academica/repositories/carga.repository.ts` | Auditado | `findByIdWithGrupo` filtra por `.eq('id', id).eq('docente_id', docenteId)`. |
| `src/app/api/planeacion/guias/route.ts` | Auditado | Valida `auth.getUser()`, `MAX_TAMANO_GUIA_BYTES` (`4 MB`) y sanea errores con `DomainError` + `toSafeUserMessage`. |
| `src/app/(dashboard)/planeacion/actions.ts` | Auditado | `generarJustificacionIaAction` valida con `GenerarJustificacionIaSchema.safeParse`, `getClienteAutenticado()` (`auth.getUser()`) y `toSafeUserMessage` sin persistir en BD. |
| `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` | Auditado | `'use client'` sin imports de Supabase; expone `generarJustificacionIaAction`. |
| `src/features/planeacion/components/TarjetaPlaneacion.tsx` | Auditado | `'use client'` sin imports de Supabase; límite UI y mensajes actualizados a `4 MB`. |
| `src/features/planeacion/components/FormularioPlaneacionModal.tsx` | Auditado | `'use client'` sin imports de Supabase; botón IA controlado por `useEstadoConexion()`, actualiza únicamente estado local del `textarea` con aviso de revisión humana. |
| `src/features/observador/schemas/observacion.schema.ts` | Auditado | `SugerirDetalleFormalIaSchema` (`id` UUID, `categoria` opcional, `borrador_actual` máx 2000). |
| `src/features/observador/repositories/observador.repository.ts` | Auditado | `findByIdConContexto` filtra por `.eq('id', id).eq('docente_id', docenteId)`. |
| `src/features/observador/services/observador.service.ts` | Auditado | `sugerirDetalleFormalConIa` aplica `requireDocenteId`, `findByIdConContexto`, bloqueo a `anulada`, `sanitizarPiiEstudiante` sobre `nota_rapida` y `borrador_actual`, sin incluir `nombre_completo`, `numero_lista` ni `estudiante_id` en el prompt, y sin mutar BD ni `revisada_en_pc`. |
| `src/app/(dashboard)/pendientes/actions.ts` | Auditado | `sugerirDetalleFormalIaAction` valida con `safeParse`, `getClienteAutenticado()` (`auth.getUser()`) y `toSafeUserMessage` sin mutar BD ni revalidar. |
| `src/features/observador/components/BandejaRevisionPcView.tsx` | Auditado | `'use client'` sin imports de Supabase; botón IA controlado por `useEstadoConexion()`, coloca la sugerencia en el estado del editor para revisión manual antes de guardar. |
| `src/shared/ui/useEstadoConexion.ts` | Auditado | Hook `'use client'` SSR-safe (`typeof window === 'undefined'`, `typeof navigator !== 'undefined'`), sin imports de Supabase. |

## Hallazgos por severidad

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| — | — | Ningún hallazgo de seguridad de severidad ALTA, MEDIA o BAJA en Sprint S5. | Ninguna requerida. |

**Resumen de conteo actual:**
- **ALTA:** `0`
- **MEDIA:** `0`
- **BAJA:** `0`

### Notas técnicas de revisión (informativas, sin riesgo de seguridad)
1. **Análisis de casos límite en `src/shared/ai/sanitizarPiiEstudiante.ts`:**
   - **Normalización Unicode y diacríticos:** Normaliza la entrada con `NFC` (`línea 139`), extrae claves con `NFD` removiendo marcas combinadas (`líneas 41-48`) y construye patrones insensibles a tildes (`a/e/i/o/u/n/c`) escapando metacaracteres de regex (`escaparCaracterRegex`, `línea 50`) con fronteras Unicode `(?<![\p{L}\p{N}_])...(?![\p{L}\p{N}_])` y bandera `giu`.
   - **Orden de redacción y falsos negativos:** Redacta correos, documentos explícitos (`CC`, `TI`, `NUIP`, `RC`, `documento`, `identificación` con 6+ dígitos) y teléfonos (7–15 dígitos, excluyendo fechas `YYYY-MM-DD`) **antes** de redactar nombres/alias (`líneas 142-154`), evitando que partes numéricas o correos se filtren o rompan el reemplazo.
   - **Repeticiones y conectores:** Excluye conectores (`de`, `la`, `del`, `el`, etc.) y tokens `< 2` caracteres para evitar reemplazos masivos, y colapsa repeticiones consecutivas de `el estudiante` (`líneas 38-39, 157`). Como trade-off conservador a favor de la privacidad del menor, apellidos que coincidan con sustantivos comunes (ej. *Cruz*, *Luz*, *Mesa*) también se sustituyen por `el estudiante` si aparecen en la nota.
2. **Nota para Fase 4 (`04-testing`):** En `src/features/planeacion/services/guiasStorage.test.ts:138, 179` (archivo de pruebas, fuera de código de producción) aún figuran comentarios/descripciones con el texto `'5 MB'`; actualizar dichos textos de prueba a `'4 MB'` al ampliar la suite de S5.

## Checklist completo de verificaciones S5

### 1. Confidencialidad de `GEMINI_API_KEY` y ejecución server-only
- [x] `GEMINI_API_KEY` aparece únicamente en `src/shared/ai/geminiClient.ts:68` (`deps?.apiKey ?? process.env.GEMINI_API_KEY ?? ''`).
- [x] `0` coincidencias de `NEXT_PUBLIC_GEMINI` en todo `src/`.
- [x] `0` imports de `geminiClient.ts` en componentes `'use client'` (solo importado en `planeacion.service.ts:4` y `observador.service.ts:5`).
- [x] La clave se envía en el header HTTP `'x-goog-api-key': apiKey` (`geminiClient.ts:99`), nunca como parámetro `?key=` en la URL (`${GEMINI_API_BASE_URL}/${encodeURIComponent(model)}:generateContent`).
- [x] Nunca se imprime ni expone `GEMINI_API_KEY`, cabeceras ni cuerpos crudos de error en logs o mensajes (`DomainError` con mensajes genéricos en `401/403`, `429`, timeout y fallos de red).
- [x] Guarda `typeof window !== 'undefined'` verificada en `geminiClient.ts:61-66` (`FORBIDDEN`).
- [x] `AbortSignal.timeout(timeoutMs)` con `GEMINI_TIMEOUT_MS = 15_000` (`geminiClient.ts:7, 116`) y validación Zod `GeminiGenerateContentResponseSchema.safeParse(jsonPayload)` (`geminiClient.ts:11-29, 160`).

### 2. Privacidad de menores (PII) en `observador` (`sugerirDetalleFormalConIa`)
- [x] `sugerirDetalleFormalConIa` (`observador.service.ts:301-378`) **nunca** incluye `nombre_completo`, `numero_lista`, `estudiante_id`, correos, teléfonos ni documentos en `systemInstruction` ni en `userPrompt`.
- [x] Tanto `observacion.nota_rapida` (`líneas 327-330`) como `datos.borrador_actual` (`líneas 336-338`) pasan obligatoriamente por `sanitizarPiiEstudiante(..., nombreEstudiante)`.
- [x] Si `notaSaneada.length < 3`, se sustituye por `` `Registro realizado sobre ${MARCADOR_ESTUDIANTE}.` `` (`líneas 331-334`).
- [x] `sanitizarPiiEstudiante.ts` maneja correctamente repeticiones, alias opcionales, diacríticos NFC/NFD, metacaracteres escapados y fronteras Unicode `(?<![\p{L}\p{N}_])...(?![\p{L}\p{N}_])`.

### 3. Human-in-the-Loop estricto
- [x] `generarJustificacionIa` (`planeacion.service.ts:536-587`) y `generarJustificacionIaAction` (`planeacion/actions.ts:331-370`) no ejecutan inserciones ni actualizaciones en BD; solo devuelven `{ justificacion }` al editor (`FormularioPlaneacionModal.tsx:258-261`) para revisión manual antes de guardar.
- [x] `sugerirDetalleFormalConIa` (`observador.service.ts:301-378`) y `sugerirDetalleFormalIaAction` (`pendientes/actions.ts:141-180`) no ejecutan actualizaciones en BD ni marcan `revisada_en_pc = true`; solo devuelven `{ sugerencia }` al editor (`BandejaRevisionPcView.tsx:201-205`) para confirmación manual del docente.

### 4. Defensa en profundidad y errores saneados
- [x] `requireDocenteId(supabase)` (`supabase.auth.getUser()`) verificado en `generarJustificacionIa` (`planeacion.service.ts:541`) y `sugerirDetalleFormalConIa` (`observador.service.ts:306`).
- [x] `supabase.auth.getUser()` verificado en `planeacion/actions.ts:27`, `pendientes/actions.ts:22`, `planeacion/page.tsx:38`, `pendientes/page.tsx:42` y `api/planeacion/guias/route.ts:34`.
- [x] Filtro `.eq('docente_id', docenteId)` verificado en `observadorRepo.findByIdConContexto` (`observador.repository.ts:60-75`) y `cargaRepo.findByIdWithGrupo` (`carga.repository.ts:53-66`).
- [x] Bloqueo de observaciones anuladas en `sugerirDetalleFormalConIa` (`observador.service.ts:319-324`).
- [x] Validación con `safeParse` y saneamiento de errores mediante `DomainError` + `toSafeUserMessage` en `pendientes/actions.ts`, `planeacion/actions.ts` y `api/planeacion/guias/route.ts`.

### 5. Consistencia del límite Vercel `4 MB` (`4 * 1024 * 1024`)
- [x] `MAX_TAMANO_GUIA_BYTES = 4 * 1024 * 1024` verificado en `planeacion.schema.ts:6`, `guiasStorage.ts:111`, `planeacion.service.ts:362`, `api/planeacion/guias/route.ts:75` y `TarjetaPlaneacion.tsx:186`.
- [x] `0` coincidencias de `'5 MB'` en código de producción `src/` (excluyendo `*.test.*`).

### 6. Barridos e integridad
- [x] `0` usos en `src/` de `NEXT_PUBLIC_GEMINI`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`, `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `: any`, `as any`.
- [x] `0` usos de `getPublicUrl` en código de producción `src/` (únicamente mocks en `guiasStorage.test.ts` que verifican que no se invoca).
- [x] `0` imports de `@supabase/` o `shared/supabase` en componentes `'use client'` de S5 (`planeacion/components`, `observador/components`, `(dashboard)/planeacion`, `(dashboard)/pendientes`, `shared/ui`).
- [x] Confirmado vía `git status --short` y `git diff --stat` que `supabase/schema.sql`, `supabase/storage_policies.sql`, `next.config.ts` y `package.json` permanecen intactos.

## Salida exacta de los barridos ejecutados

### 1. Barrido de patrones prohibidos y peligrosos en `src/` (todos los archivos)
Comando:
```powershell
$allSrc = Get-ChildItem -Path src -Recurse -File; Write-Output "=== BARRIDO COMPLETO SRC (ALL FILES) ==="; $allSrc | Select-String -Pattern "NEXT_PUBLIC_GEMINI|SERVICE_ROLE_KEY|sb_secret_|getPublicUrl|getSession\s*\(|toISOString\(\)\.slice\(0,\s*10\)|(?<![A-Za-z0-9_-])dark:|--color-dark-|@custom-variant\s+dark|\.env\.local|:\s*any\b|\bas\s+any\b" | Format-Table Path, LineNumber, Line -AutoSize
```
Salida exacta (exit code `0`):
```text
=== BARRIDO COMPLETO SRC (ALL FILES) ===

Path                                                                               LineNumber Line                     
----                                                                               ---------- ----                     
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        519       const getPublicU...
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        543             getPublicU...
C:\proyectos\gestion-docente\src\features\planeacion\services\guiasStorage.test.ts        560       expect(getPublic...
```

### 2. Barrido en código de producción `src/` (excluyendo `*.test.*`) incluyendo `'5 MB'`
Comando:
```powershell
Get-ChildItem -Path src -Recurse -File | Where-Object { $_.Name -notmatch "\.test\." } | Select-String -Pattern "NEXT_PUBLIC_GEMINI|SERVICE_ROLE_KEY|sb_secret_|getPublicUrl|getSession\s*\(|toISOString\(\)\.slice\(0,\s*10\)|(?<![A-Za-z0-9_-])dark:|--color-dark-|@custom-variant\s+dark|\.env\.local|5\s*MB" | Format-Table Path, LineNumber, Line -AutoSize
```
Salida exacta (exit code `0`): `0` coincidencias (salida vacía).

### 3. Ubicación exclusiva de `GEMINI_API_KEY`, aislamiento de componentes `'use client'` S5 e integridad de archivos protegidos
Comandos:
```powershell
Get-ChildItem -Path src -Recurse -File | Select-String -Pattern "GEMINI_API_KEY" | Format-Table Path, LineNumber, Line -AutoSize
Get-ChildItem -Path "src\features\planeacion\components", "src\features\observador\components", "src\app\(dashboard)\planeacion", "src\app\(dashboard)\pendientes", "src\shared\ui" -Recurse -File | Where-Object { (Get-Content -LiteralPath $_.FullName -First 5) -match "'use client'" } | Select-String -Pattern "@supabase/|shared/supabase" | Format-Table Path, LineNumber, Line -AutoSize
git status --short -- supabase/schema.sql supabase/storage_policies.sql next.config.ts package.json
```
Salida exacta (exit code `0`):
```text
Path                                                       LineNumber Line                                             
----                                                       ---------- ----                                             
C:\proyectos\gestion-docente\src\shared\ai\geminiClient.ts         68   const apiKey = (deps?.apiKey ?? process.env....
```
*(0 coincidencias de imports Supabase en componentes `'use client'` S5 y 0 cambios en `supabase/schema.sql`, `supabase/storage_policies.sql`, `next.config.ts` y `package.json`).*

## Próximo paso
- Proceder con Fase 4 (`04-testing`) cubriendo pruebas unitarias y de seguridad para `geminiClient`, `sanitizarPiiEstudiante`, `planeacion.service.generarJustificacionIa`, `observador.service.sugerirDetalleFormalConIa`, `useEstadoConexion` y actualización de textos de prueba `5 MB` -> `4 MB` en `guiasStorage.test.ts`.
