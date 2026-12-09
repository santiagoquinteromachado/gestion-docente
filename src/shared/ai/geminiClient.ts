import { z } from 'zod';
import { DomainError } from '@/shared/errors/DomainError';

export const GEMINI_API_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';
export const GEMINI_MODEL_DEFAULT = 'gemini-flash-lite-latest';
export const GEMINI_TIMEOUT_MS = 15_000;

const MODELO_GEMINI_REGEX = /^[a-z0-9._-]{3,64}$/i;

export const GeminiGenerateContentResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                }),
              )
              .min(1),
          })
          .optional(),
      }),
    )
    .min(1),
});

export type GenerarTextoGeminiInput = {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
};

export type GenerarTextoGeminiDeps = {
  fetchImpl?: typeof fetch;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
};

function esErrorTimeoutOAbort(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('name' in error)) {
    return false;
  }
  const nombre = (error as { name?: unknown }).name;
  return nombre === 'AbortError' || nombre === 'TimeoutError';
}

/**
 * Ejecuta una generación de texto contra la API REST de Gemini exclusivamente en servidor.
 * Nunca expone la clave ni detalles técnicos de red al cliente.
 */
export async function generarTextoGemini(
  input: GenerarTextoGeminiInput,
  deps?: GenerarTextoGeminiDeps,
): Promise<string> {
  if (typeof window !== 'undefined') {
    throw new DomainError(
      'El asistente de IA solo puede ejecutarse en el servidor.',
      'FORBIDDEN',
    );
  }

  const apiKey = (deps?.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (apiKey.length === 0) {
    throw new DomainError(
      'El asistente de IA no está configurado en el servidor.',
      'DOMAIN_RULE',
    );
  }

  const rawModel =
    (deps?.model ?? process.env.GEMINI_MODEL ?? GEMINI_MODEL_DEFAULT).trim() ||
    GEMINI_MODEL_DEFAULT;
  const model = MODELO_GEMINI_REGEX.test(rawModel)
    ? rawModel
    : GEMINI_MODEL_DEFAULT;

  const timeoutMs =
    typeof deps?.timeoutMs === 'number' &&
    Number.isFinite(deps.timeoutMs) &&
    deps.timeoutMs > 0
      ? deps.timeoutMs
      : GEMINI_TIMEOUT_MS;

  const fetchImpl = deps?.fetchImpl ?? fetch;
  const endpoint = `${GEMINI_API_BASE_URL}/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: input.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: input.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: input.temperature ?? 0.4,
          maxOutputTokens: input.maxOutputTokens ?? 600,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (esErrorTimeoutOAbort(error)) {
      throw new DomainError(
        'El asistente de IA tardó demasiado en responder. Intenta nuevamente.',
        'DOMAIN_RULE',
      );
    }
    throw new DomainError(
      'No fue posible conectar con el asistente de IA. Verifica tu conexión.',
      'DOMAIN_RULE',
    );
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new DomainError(
        'Se alcanzó temporalmente el límite de consultas de IA. Intenta en unos minutos.',
        'CONFLICT',
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new DomainError(
        'El servicio de IA no pudo validar las credenciales del servidor.',
        'DOMAIN_RULE',
      );
    }
    throw new DomainError(
      'El asistente de IA no está disponible en este momento.',
      'DOMAIN_RULE',
    );
  }

  let jsonPayload: unknown;
  try {
    jsonPayload = await response.json();
  } catch {
    throw new DomainError(
      'La respuesta del asistente de IA no tuvo el formato esperado. Intenta de nuevo.',
      'DOMAIN_RULE',
    );
  }

  const parsed = GeminiGenerateContentResponseSchema.safeParse(jsonPayload);
  if (!parsed.success) {
    throw new DomainError(
      'La respuesta del asistente de IA no tuvo el formato esperado. Intenta de nuevo.',
      'DOMAIN_RULE',
    );
  }

  const partes = parsed.data.candidates[0]?.content?.parts ?? [];
  const textoGenerado = partes
    .map((part) => part.text ?? '')
    .join('')
    .trim();

  if (textoGenerado.length === 0) {
    throw new DomainError(
      'La respuesta del asistente de IA no tuvo el formato esperado. Intenta de nuevo.',
      'DOMAIN_RULE',
    );
  }

  return textoGenerado;
}
