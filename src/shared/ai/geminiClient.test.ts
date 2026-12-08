import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GEMINI_MODEL_DEFAULT,
  generarTextoGemini,
} from '@/shared/ai/geminiClient';
import { DomainError } from '@/shared/errors/DomainError';

const API_KEY_PRUEBA = 'AIza-secreto-prueba-no-exponer-998877';

describe('geminiClient (S5)', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it('envía petición POST segura a Gemini sin ?key= en URL, con header x-goog-api-key y concatena/hace trim de partes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: '  Primera parte de justificación. ' },
                  { text: 'Segunda parte coherente.  ' },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const texto = await generarTextoGemini(
      {
        systemInstruction: 'Eres asesor pedagógico.',
        userPrompt: 'Redacta justificación para fracciones.',
        temperature: 0.35,
        maxOutputTokens: 450,
      },
      {
        fetchImpl: fetchMock as unknown as typeof fetch,
        apiKey: API_KEY_PRUEBA,
      },
    );

    expect(texto).toBe(
      'Primera parte de justificación. Segunda parte coherente.',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL_DEFAULT}:generateContent`,
    );
    expect(url).not.toContain('?key=');
    expect(url).not.toContain(API_KEY_PRUEBA);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY_PRUEBA,
    });

    const body = JSON.parse(String(init.body)) as {
      systemInstruction: { parts: Array<{ text: string }> };
      contents: Array<{ role: string; parts: Array<{ text: string }> }>;
      generationConfig: { temperature: number; maxOutputTokens: number };
    };
    expect(body).toEqual({
      systemInstruction: {
        parts: [{ text: 'Eres asesor pedagógico.' }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Redacta justificación para fracciones.' }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 450,
      },
    });
  });

  it('lee el modelo desde GEMINI_MODEL y hace fallback a gemini-flash-lite-latest si el modelo es inválido', async () => {
    expect(GEMINI_MODEL_DEFAULT).toBe('gemini-flash-lite-latest');
    process.env.GEMINI_API_KEY = API_KEY_PRUEBA;
    process.env.GEMINI_MODEL = 'gemini-2.5-pro';

    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Respuesta válida' }] } }],
        }),
        { status: 200 },
      ),
    );

    await generarTextoGemini(
      { systemInstruction: 'Sys', userPrompt: 'Usr' },
      { fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent',
    );

    process.env.GEMINI_MODEL = 'modelo invalido/../../con espacios';
    await generarTextoGemini(
      { systemInstruction: 'Sys', userPrompt: 'Usr' },
      { fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL_DEFAULT}:generateContent`,
    );
  });

  it('aplica guarda estricta de servidor cuando window está definido y no invoca fetch', async () => {
    vi.stubGlobal('window', {});
    const fetchMock = vi.fn();

    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetchMock as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof DomainError && err.code === 'FORBIDDEN',
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rechaza con DomainError controlado ante GEMINI_API_KEY faltante o vacía', async () => {
    delete process.env.GEMINI_API_KEY;
    const fetchMock = vi.fn();

    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        { fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError && err.code === 'DOMAIN_RULE',
    );

    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        { fetchImpl: fetchMock as unknown as typeof fetch, apiKey: '   ' },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError && err.code === 'DOMAIN_RULE',
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mapea HTTP 429 a CONFLICT y HTTP 401/403/500 a DOMAIN_RULE sin exponer el secreto', async () => {
    const fetch429 = vi
      .fn()
      .mockResolvedValue(new Response('rate limit', { status: 429 }));

    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetch429 as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof DomainError && err.code === 'CONFLICT',
    );

    for (const status of [401, 403, 500]) {
      const fetchError = vi.fn().mockResolvedValue(
        new Response(`Upstream error with key ${API_KEY_PRUEBA}`, { status }),
      );

      let errorCapturado: unknown;
      try {
        await generarTextoGemini(
          { systemInstruction: 'Sys', userPrompt: 'Usr' },
          {
            fetchImpl: fetchError as unknown as typeof fetch,
            apiKey: API_KEY_PRUEBA,
          },
        );
      } catch (err) {
        errorCapturado = err;
      }

      expect(errorCapturado).toBeInstanceOf(DomainError);
      expect((errorCapturado as DomainError).code).toBe('DOMAIN_RULE');
      expect((errorCapturado as DomainError).message).not.toContain(
        API_KEY_PRUEBA,
      );
      expect((errorCapturado as DomainError).message).not.toContain(
        'Upstream error',
      );
    }
  });

  it('mapea AbortError, TimeoutError y errores de red de fetch a DOMAIN_RULE sin filtrar trazas crudas', async () => {
    for (const name of ['AbortError', 'TimeoutError']) {
      const abortErr = new Error(`Failed with ${API_KEY_PRUEBA}`);
      abortErr.name = name;
      const fetchAbort = vi.fn().mockRejectedValue(abortErr);

      await expect(
        generarTextoGemini(
          { systemInstruction: 'Sys', userPrompt: 'Usr' },
          {
            fetchImpl: fetchAbort as unknown as typeof fetch,
            apiKey: API_KEY_PRUEBA,
          },
        ),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError &&
          err.code === 'DOMAIN_RULE' &&
          !err.message.includes(API_KEY_PRUEBA),
      );
    }

    const fetchRed = vi
      .fn()
      .mockRejectedValue(new TypeError(`ECONNREFUSED ${API_KEY_PRUEBA}`));

    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetchRed as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError &&
        err.code === 'DOMAIN_RULE' &&
        !err.message.includes('ECONNREFUSED') &&
        !err.message.includes(API_KEY_PRUEBA),
    );
  });

  it('rechaza con DOMAIN_RULE ante JSON malformado, esquema Zod inválido o texto generado vacío', async () => {
    const fetchJsonMalo = vi
      .fn()
      .mockResolvedValue(new Response('{no-es-json', { status: 200 }));
    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetchJsonMalo as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError && err.code === 'DOMAIN_RULE',
    );

    const fetchZodInvalido = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
      );
    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetchZodInvalido as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError && err.code === 'DOMAIN_RULE',
    );

    const fetchTextoVacio = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '   ' }] } }],
        }),
        { status: 200 },
      ),
    );
    await expect(
      generarTextoGemini(
        { systemInstruction: 'Sys', userPrompt: 'Usr' },
        {
          fetchImpl: fetchTextoVacio as unknown as typeof fetch,
          apiKey: API_KEY_PRUEBA,
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof DomainError && err.code === 'DOMAIN_RULE',
    );
  });
});
