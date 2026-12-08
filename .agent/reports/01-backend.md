# REPORT — Agente 01: Backend / Supabase (Sprint S5)

## Metadatos
- Estado: ✅ Fase 1 Backend S5 completada (`0` errores TypeScript, `0` errores ESLint, `177/177` tests S1–S4 en verde)
- Sprint: S5

## Archivos creados / modificados
| Ruta | Acción | Exportaciones / Cambios clave |
|---|---|---|
| `src/shared/ai/sanitizarPiiEstudiante.ts` | creado | Exporta `MARCADOR_ESTUDIANTE` (`'el estudiante'`), `sanitizarPiiEstudiante(texto, nombreCompleto?, opciones?)` y `contieneNombreEstudiante(texto, nombreCompleto?)`. Redacta correos (`[correo redactado]`), documentos tras `CC`/`TI`/`NUIP`/`RC`/`documento`/`identificación` (`[documento redactado]`), teléfonos de 7+ dígitos (`[teléfono redactado]`) preservando fechas `YYYY-MM-DD`, y sustituye nombre completo, `aliasAdicionales` y tokens significativos (`>= 2` chars sin conectores) de forma insensible a mayúsculas y tildes respetando fronteras Unicode, colapsando repeticiones y preservando saltos de línea. |
| `src/shared/ai/geminiClient.ts` | creado | Exporta `GEMINI_API_BASE_URL`, `GEMINI_MODEL_DEFAULT` (`'gemini-2.5-flash'`), `GEMINI_TIMEOUT_MS` (`15_000`), `GeminiGenerateContentResponseSchema`, `GenerarTextoGeminiInput`, `GenerarTextoGeminiDeps` y `generarTextoGemini(input, deps?)`. Ejecución exclusiva en servidor (`typeof window !== 'undefined'` -> `DomainError(..., 'FORBIDDEN')`), `fetch` nativo con header `x-goog-api-key`, `AbortSignal.timeout(timeoutMs)`, validación de modelo `/^[a-z0-9._-]{3,64}$/i`, validación Zod de respuesta y mapeo de errores sin exponer `GEMINI_API_KEY`. |
| `src/features/planeacion/schemas/planeacion.schema.ts` | modificado | Actualiza `MAX_TAMANO_GUIA_BYTES` a `4 * 1024 * 1024` (4 MB) y mensaje en `RecursoStorageGuiaSchema`. Añade `justificacion_ia` (`.string().trim().max(2500).nullish()`, sin `.default`) a `CrearPlaneacionSchema` y por extensión a `ActualizarPlaneacionSchema`. Agrega `GenerarJustificacionIaSchema` y `GenerarJustificacionIaInput`. |
| `src/features/planeacion/services/guiasStorage.ts` | modificado | Actualiza mensaje de límite máximo en `validarArchivoGuia` de `'5 MB'` a `'4 MB'`. |
| `src/features/planeacion/services/planeacion.service.ts` | modificado | Actualiza mensaje de límite real en `subirGuiaPlaneacion` a `'4 MB'`. En `crearPlaneacion` y `actualizarPlaneacion` normaliza y persiste `justificacion_ia` condicionalmente solo cuando `!== undefined`. Agrega `generarJustificacionIa(input, aiDeps?)` usando `cargaRepo.findByIdWithGrupo(datos.asignacion_id, docenteId)` y `generarTextoGemini` sin persistir en BD. |
| `src/features/observador/schemas/observacion.schema.ts` | modificado | Agrega `SugerirDetalleFormalIaSchema` (`id`, `categoria?`, `borrador_actual?`) y exporta `SugerirDetalleFormalIaInput`. |
| `src/features/observador/repositories/observador.repository.ts` | modificado | Agrega `findByIdConContexto(id, docenteId): Promise<ObservacionBandejaRow \| null>` con `.eq('id', id).eq('docente_id', docenteId).maybeSingle()`. |
| `src/features/observador/services/observador.service.ts` | modificado | Agrega `sugerirDetalleFormalConIa(input, aiDeps?)` con `requireDocenteId`, validación de existencia y rechazo `DOMAIN_RULE` si `anulada === true`, saneamiento estricto con `sanitizarPiiEstudiante` de `nota_rapida` y `borrador_actual`, envío a Gemini sin `nombre_completo`, `numero_lista` ni `estudiante_id`, y retorno `{ sugerencia }` sin modificar la BD (Human-in-the-Loop). |

## Verificaciones ejecutadas
| Comando | Resultado | Evidencia observada |
|---|---|---|
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'NEXT_PUBLIC_GEMINI\|SERVICE_ROLE_KEY\|sb_secret_\|getPublicUrl\|getSession\(\)\|toISOString\(\)\.slice\(0,\s*10\)\|:\s*any\b\|\bas\s+any\b'` | ✅ | Exit code `0`. `0` usos reales; únicas 3 coincidencias son del mock `getPublicUrlMock` en `src/features/planeacion/services/guiasStorage.test.ts` (líneas 519, 543, 560). |
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'GEMINI_API_KEY'` | ✅ | Exit code `0`. Única coincidencia: `src/shared/ai/geminiClient.ts:68`. |
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores ni advertencias. |
| `npm run lint` | ✅ | `> gestion-docente@0.1.0 lint` / `> eslint`, exit code `0`. |
| `npx vitest run` | ✅ | Exit code `0`. `Test Files  16 passed (16)`, `Tests  177 passed (177)`, duración `43.77s`. |

## Checks de Seguridad y Privacidad
- [x] `geminiClient.ts` bloquea ejecución en navegador (`typeof window !== 'undefined'`), usa `x-goog-api-key`, `AbortSignal.timeout(15000)`, nunca usa `NEXT_PUBLIC_` ni expone `GEMINI_API_KEY`.
- [x] `observador.service.ts` sanea `nota_rapida` y `borrador_actual` con `sanitizarPiiEstudiante` antes de invocar a Gemini, excluye `nombre_completo`, `numero_lista` y `estudiante_id` del prompt, y no persiste ni marca `revisada_en_pc = true`.
- [x] Todas las consultas/operaciones usan `requireDocenteId(supabase)` (`auth.getUser()`) y `.eq('docente_id', docenteId)`.
- [x] Sin modificaciones en UI, `src/app/`, `supabase/`, `next.config.ts`, `package.json`, `.env*`, ni archivos `*.test.ts`.
