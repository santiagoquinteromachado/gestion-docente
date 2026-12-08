import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  BUCKET_GUIAS,
  MAX_TAMANO_GUIA_BYTES,
  RecursoStorageGuiaSchema,
  esRecursoEnlaceObjeto,
  esRecursoStorageGuia,
  esRecursoUrlString,
  normalizarRecursosUrls,
  type RecursoStorageGuia,
} from '@/features/planeacion/schemas/planeacion.schema';
import {
  SIGNED_URL_TTL_SEGUNDOS,
  construirRutaGuiaStorage,
  perteneceRutaGuiaADocente,
  sanitizarNombreArchivoGuia,
  validarArchivoGuia,
  validarFirmaBinariaGuia,
  validarPropiedadRutaGuia,
} from '@/features/planeacion/services/guiasStorage';
import { createPlaneacionService } from '@/features/planeacion/services/planeacion.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTRO_DOCENTE_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PLAN_ID = '77777777-7777-4777-8777-777777777777';
const OTRA_PLAN_ID = '88888888-8888-4888-8888-888888888888';

const RUTA_VALIDA = `${DOCENTE_ID}/planeaciones/${PLAN_ID}/11111111-1111-4111-8111-111111111111-guia.pdf`;
const RUTA_AJENA_DOCENTE = `${OTRO_DOCENTE_ID}/planeaciones/${PLAN_ID}/11111111-1111-4111-8111-111111111111-guia.pdf`;
const RUTA_OTRA_PLANEACION = `${DOCENTE_ID}/planeaciones/${OTRA_PLAN_ID}/11111111-1111-4111-8111-111111111111-guia.pdf`;

function crearPdfBytes(): Uint8Array {
  return new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
}

function crearJpegBytes(): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
}

function crearPngBytes(): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
}

function crearWebpBytes(): Uint8Array {
  return new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
}

function crearCargaRow(): Tables<'carga_academica'> {
  return {
    id: ASIGNACION_ID,
    docente_id: DOCENTE_ID,
    grupo_id: '22222222-2222-4222-8222-222222222222',
    materia: 'Matemáticas',
    color_hex: '#16a34a',
    activa: true,
    created_at: '2026-02-01T10:00:00.000Z',
  };
}

function crearPlaneacionRow(
  overrides: Partial<Tables<'planeaciones'>> = {},
): Tables<'planeaciones'> {
  return {
    id: PLAN_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_ID,
    fecha_clase: '2026-12-07',
    tema: 'Fracciones equivalentes',
    objetivo_pedagogico: 'Representar fracciones en la recta.',
    justificacion_ia: null,
    recursos_urls: [],
    ejecutada: false,
    created_at: '2026-12-06T12:00:00.000Z',
    ...overrides,
  };
}

function crearRecursoStorage(
  overrides: Partial<RecursoStorageGuia> = {},
): RecursoStorageGuia {
  return {
    tipo: 'storage',
    bucket: BUCKET_GUIAS,
    path: RUTA_VALIDA,
    nombre: 'guia.pdf',
    mimeType: 'application/pdf',
    tamanoBytes: 1024,
    ...overrides,
  };
}

describe('guiasStorage y flujos S4 de planeacion.service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('RecursoStorageGuiaSchema y normalizarRecursosUrls', () => {
    it('mantiene retrocompatibilidad total con los 3 formatos y rechaza valores peligrosos o fuera de contrato', () => {
      const recursoStorage = crearRecursoStorage();
      expect(RecursoStorageGuiaSchema.safeParse(recursoStorage).success).toBe(
        true,
      );

      // Rechaza bucket distinto a 'guias'
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          bucket: 'evidencias',
        }).success,
      ).toBe(false);

      // Rechaza rutas con .., \, o / inicial
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          path: `/${RUTA_VALIDA}`,
        }).success,
      ).toBe(false);
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          path: `${DOCENTE_ID}/planeaciones/${PLAN_ID}/../secreto.pdf`,
        }).success,
      ).toBe(false);
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          path: `${DOCENTE_ID}\\planeaciones\\${PLAN_ID}\\guia.pdf`,
        }).success,
      ).toBe(false);

      // Rechaza tamaños <= 0 o > 4 MB
      expect(MAX_TAMANO_GUIA_BYTES).toBe(4 * 1024 * 1024);
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          tamanoBytes: 0,
        }).success,
      ).toBe(false);
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          tamanoBytes: -10,
        }).success,
      ).toBe(false);
      expect(
        RecursoStorageGuiaSchema.safeParse({
          ...recursoStorage,
          tamanoBytes: MAX_TAMANO_GUIA_BYTES + 1,
        }).success,
      ).toBe(false);

      const normalizados = normalizarRecursosUrls([
        { titulo: '  Enlace objeto ', url: 'https://aulaclara.edu.co/recurso' },
        'https://aulaclara.edu.co/guia.pdf',
        recursoStorage,
        'javascript:alert(1)',
        { titulo: 'Malicioso', url: 'javascript:void(0)' },
        { ...recursoStorage, bucket: 'evidencias' },
      ]);

      expect(normalizados).toEqual([
        { titulo: 'Enlace objeto', url: 'https://aulaclara.edu.co/recurso' },
        'https://aulaclara.edu.co/guia.pdf',
        recursoStorage,
      ]);
      expect(esRecursoEnlaceObjeto(normalizados[0]!)).toBe(true);
      expect(esRecursoUrlString(normalizados[1]!)).toBe(true);
      expect(esRecursoStorageGuia(normalizados[2]!)).toBe(true);
    });
  });

  describe('validarArchivoGuia y validarFirmaBinariaGuia', () => {
    it('acepta MIME permitidos hasta 4 MB exactos y rechaza tipos/tamaños prohibidos', () => {
      const mimesAceptados = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
      ] as const;

      for (const mimeType of mimesAceptados) {
        const res = validarArchivoGuia({
          nombre: 'guia_aula',
          mimeType,
          tamanoBytes: MAX_TAMANO_GUIA_BYTES,
        });
        expect(res.mimeType).toBe(mimeType);
        expect(res.tamanoBytes).toBe(MAX_TAMANO_GUIA_BYTES);
      }

      for (const mimeInvalido of [
        'text/html',
        'image/svg+xml',
        'application/zip',
      ]) {
        expect(() =>
          validarArchivoGuia({
            nombre: 'archivo',
            mimeType: mimeInvalido,
            tamanoBytes: 1024,
          }),
        ).toThrowError(DomainError);
      }

      expect(() =>
        validarArchivoGuia({
          nombre: 'vacio.pdf',
          mimeType: 'application/pdf',
          tamanoBytes: 0,
        }),
      ).toThrowError(DomainError);

      expect(() =>
        validarArchivoGuia({
          nombre: 'pesado.pdf',
          mimeType: 'application/pdf',
          tamanoBytes: MAX_TAMANO_GUIA_BYTES + 1,
        }),
      ).toThrowError(DomainError);
    });

    it('verifica magic bytes reales de PDF, JPEG, PNG y WEBP y rechaza contenido disfrazado', () => {
      expect(() =>
        validarFirmaBinariaGuia(crearPdfBytes(), 'application/pdf'),
      ).not.toThrow();
      expect(() =>
        validarFirmaBinariaGuia(crearJpegBytes(), 'image/jpeg'),
      ).not.toThrow();
      expect(() =>
        validarFirmaBinariaGuia(crearPngBytes(), 'image/png'),
      ).not.toThrow();
      expect(() =>
        validarFirmaBinariaGuia(crearWebpBytes(), 'image/webp'),
      ).not.toThrow();

      // Texto disfrazado de PDF
      const textoFalsoPdf = new TextEncoder().encode('<script>alert(1)</script>');
      expect(() =>
        validarFirmaBinariaGuia(textoFalsoPdf, 'application/pdf'),
      ).toThrowError(DomainError);

      try {
        validarFirmaBinariaGuia(textoFalsoPdf, 'application/pdf');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('VALIDATION_ERROR');
      }

      // PNG disfrazado de JPEG
      expect(() =>
        validarFirmaBinariaGuia(crearPngBytes(), 'image/jpeg'),
      ).toThrowError(DomainError);

      // RIFF sin marca WEBP
      const riffInvalido = new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x41, 0x56, 0x49, 0x20,
      ]);
      expect(() =>
        validarFirmaBinariaGuia(riffInvalido, 'image/webp'),
      ).toThrowError(DomainError);
    });
  });

  describe('sanitización, construcción y validación de rutas en Storage', () => {
    it('sanitizarNombreArchivoGuia elimina rutas/tildes y fuerza extensión coherente con MIME', () => {
      expect(
        sanitizarNombreArchivoGuia(
          'C:\\Users\\Docente\\Guía de Fracción #1!.pdf',
          'application/pdf',
        ),
      ).toBe('Guia_de_Fraccion_1.pdf');

      expect(
        sanitizarNombreArchivoGuia('../../taller.exe', 'image/png'),
      ).toBe('taller.png');

      expect(
        sanitizarNombreArchivoGuia('foto.jpeg', 'image/jpeg'),
      ).toBe('foto.jpeg');

      expect(
        sanitizarNombreArchivoGuia('...', 'application/pdf'),
      ).toBe('guia.pdf');
    });

    it('construirRutaGuiaStorage, perteneceRutaGuiaADocente y validarPropiedadRutaGuia aíslan por docente y planeación', () => {
      const ruta = construirRutaGuiaStorage(
        DOCENTE_ID,
        PLAN_ID,
        'Guía #1.pdf',
        'application/pdf',
        'sufijo01',
      );
      expect(ruta).toBe(
        `${DOCENTE_ID}/planeaciones/${PLAN_ID}/sufijo01-Guia_1.pdf`,
      );
      expect(perteneceRutaGuiaADocente(ruta, DOCENTE_ID, PLAN_ID)).toBe(true);
      expect(() =>
        validarPropiedadRutaGuia(ruta, DOCENTE_ID, PLAN_ID),
      ).not.toThrow();

      const rutasBloqueadas = [
        RUTA_AJENA_DOCENTE,
        RUTA_OTRA_PLANEACION,
        `${DOCENTE_ID}/planeaciones/${PLAN_ID}/../otro.pdf`,
        `/${ruta}`,
        `${DOCENTE_ID}\\planeaciones\\${PLAN_ID}\\guia.pdf`,
        `${DOCENTE_ID}/planeaciones/${PLAN_ID}/.oculto.pdf`,
      ];

      for (const mala of rutasBloqueadas) {
        expect(perteneceRutaGuiaADocente(mala, DOCENTE_ID, PLAN_ID)).toBe(false);
        expect(() =>
          validarPropiedadRutaGuia(mala, DOCENTE_ID, PLAN_ID),
        ).toThrowError(DomainError);
      }

      expect(() =>
        construirRutaGuiaStorage('no-uuid', PLAN_ID, 'guia.pdf', 'application/pdf'),
      ).toThrowError(DomainError);
    });
  });

  describe('createPlaneacionService — flujos S4 de guías privadas', () => {
    it('subirGuiaPlaneacion sube PDF válido con magic bytes al bucket guias y actualiza recursos_urls', async () => {
      const pdfBytes = crearPdfBytes();
      const uploadMock = vi.fn().mockResolvedValue({ error: null });
      const removeMock = vi.fn().mockResolvedValue({ error: null });
      const getUserMock = vi.fn().mockResolvedValue({
        data: { user: { id: DOCENTE_ID } },
        error: null,
      });

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: ['https://aulaclara.edu.co/v1'] }),
        error: null,
      });
      const findEqDocente = vi.fn().mockReturnValue({ maybeSingle: findMaybeSingle });
      const findEqId = vi.fn().mockReturnValue({ eq: findEqDocente });

      let payloadUpdateCapturado: unknown;
      const updateSingle = vi.fn().mockImplementation(async () => ({
        data: crearPlaneacionRow({
          recursos_urls: payloadUpdateCapturado as Tables<'planeaciones'>['recursos_urls'],
        }),
        error: null,
      }));
      const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
      const updateEqDocente = vi.fn().mockReturnValue({ select: updateSelect });
      const updateEqId = vi.fn().mockReturnValue({ eq: updateEqDocente });
      const updateMock = vi.fn().mockImplementation((payload: { recursos_urls: unknown }) => {
        payloadUpdateCapturado = payload.recursos_urls;
        return { eq: updateEqId };
      });

      const storageFromMock = vi.fn(() => ({
        upload: uploadMock,
        remove: removeMock,
      }));

      const client = {
        auth: { getUser: getUserMock },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({ eq: findEqId }),
          update: updateMock,
        })),
        storage: { from: storageFromMock },
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const resultado = await service.subirGuiaPlaneacion({
        planeacionId: PLAN_ID,
        archivo: {
          nombre: 'Guía Fracciones.pdf',
          mimeType: 'application/pdf',
          tamanoBytes: pdfBytes.byteLength,
          bytes: pdfBytes,
        },
      });

      expect(storageFromMock).toHaveBeenCalledWith(BUCKET_GUIAS);
      expect(uploadMock).toHaveBeenCalledTimes(1);
      const [rutaSubida, bytesSubidos, opcionesSubida] = uploadMock.mock.calls[0] as [
        string,
        Uint8Array,
        { contentType: string; upsert: boolean },
      ];
      expect(rutaSubida.startsWith(`${DOCENTE_ID}/planeaciones/${PLAN_ID}/`)).toBe(true);
      expect(rutaSubida.endsWith('-Guia_Fracciones.pdf')).toBe(true);
      expect(bytesSubidos).toEqual(pdfBytes);
      expect(opcionesSubida).toEqual({
        contentType: 'application/pdf',
        upsert: false,
      });

      expect(removeMock).not.toHaveBeenCalled();
      expect(resultado.recurso).toEqual({
        tipo: 'storage',
        bucket: BUCKET_GUIAS,
        path: rutaSubida,
        nombre: 'Guía Fracciones.pdf',
        mimeType: 'application/pdf',
        tamanoBytes: pdfBytes.byteLength,
      });
    });

    it('subirGuiaPlaneacion ejecuta rollback storage.remove([path]) si falla update y rechaza cuando ya hay 10 recursos', async () => {
      const pdfBytes = crearPdfBytes();
      const uploadMock = vi.fn().mockResolvedValue({ error: null });
      const removeMock = vi.fn().mockResolvedValue({ error: null });

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: [] }),
        error: null,
      });
      const findEqDocente = vi.fn().mockReturnValue({ maybeSingle: findMaybeSingle });
      const findEqId = vi.fn().mockReturnValue({ eq: findEqDocente });

      const updateSingle = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Error al persistir JSONB' },
      });
      const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
      const updateEqDocente = vi.fn().mockReturnValue({ select: updateSelect });
      const updateEqId = vi.fn().mockReturnValue({ eq: updateEqDocente });
      const updateMock = vi.fn().mockReturnValue({ eq: updateEqId });

      const clientRollback = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({ eq: findEqId }),
          update: updateMock,
        })),
        storage: {
          from: vi.fn(() => ({
            upload: uploadMock,
            remove: removeMock,
          })),
        },
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientRollback).subirGuiaPlaneacion({
          planeacionId: PLAN_ID,
          archivo: {
            nombre: 'guia.pdf',
            mimeType: 'application/pdf',
            tamanoBytes: pdfBytes.byteLength,
            bytes: pdfBytes,
          },
        }),
      ).rejects.toBeDefined();

      expect(uploadMock).toHaveBeenCalledTimes(1);
      const rutaSubida = uploadMock.mock.calls[0]![0] as string;
      expect(removeMock).toHaveBeenCalledWith([rutaSubida]);

      // Límite máximo de 10 recursos
      const diezRecursos = Array.from({ length: 10 }, (_, idx) => ({
        titulo: `Recurso ${idx + 1}`,
        url: `https://aulaclara.edu.co/r${idx + 1}`,
      }));
      const find10MaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: diezRecursos }),
        error: null,
      });
      const upload10Mock = vi.fn();

      const client10 = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({ maybeSingle: find10MaybeSingle }),
            }),
          }),
        })),
        storage: { from: vi.fn(() => ({ upload: upload10Mock })) },
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(client10).subirGuiaPlaneacion({
          planeacionId: PLAN_ID,
          archivo: {
            nombre: 'extra.pdf',
            mimeType: 'application/pdf',
            tamanoBytes: pdfBytes.byteLength,
            bytes: pdfBytes,
          },
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'VALIDATION_ERROR',
      );
      expect(upload10Mock).not.toHaveBeenCalled();
    });

    it('obtenerUrlFirmadaGuia llama createSignedUrl(path, 300) tras verificar propiedad y bloquea rutas ajenas o ausentes', async () => {
      const createSignedUrlMock = vi.fn().mockResolvedValue({
        data: { signedUrl: 'https://storage.supabase.test/signed?token=xyz' },
        error: null,
      });
      const getPublicUrlMock = vi.fn();

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: [crearRecursoStorage()] }),
        error: null,
      });

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({ maybeSingle: findMaybeSingle }),
            }),
          }),
        })),
        storage: {
          from: vi.fn(() => ({
            createSignedUrl: createSignedUrlMock,
            getPublicUrl: getPublicUrlMock,
          })),
        },
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const firmada = await service.obtenerUrlFirmadaGuia({
        planeacionId: PLAN_ID,
        path: RUTA_VALIDA,
      });

      expect(firmada).toEqual({
        signedUrl: 'https://storage.supabase.test/signed?token=xyz',
        path: RUTA_VALIDA,
        expiresIn: SIGNED_URL_TTL_SEGUNDOS,
      });
      expect(createSignedUrlMock).toHaveBeenCalledWith(RUTA_VALIDA, 300);
      expect(getPublicUrlMock).not.toHaveBeenCalled();

      // Bloquea path de otro docente / otra planeación sin llamar createSignedUrl
      await expect(
        service.obtenerUrlFirmadaGuia({
          planeacionId: PLAN_ID,
          path: RUTA_AJENA_DOCENTE,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'FORBIDDEN',
      );

      await expect(
        service.obtenerUrlFirmadaGuia({
          planeacionId: PLAN_ID,
          path: RUTA_OTRA_PLANEACION,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'FORBIDDEN',
      );

      // Bloquea path estructuralmente válido pero ausente en recursos_urls
      const rutaAusente = `${DOCENTE_ID}/planeaciones/${PLAN_ID}/99999999-9999-4999-8999-999999999999-ausente.pdf`;
      await expect(
        service.obtenerUrlFirmadaGuia({
          planeacionId: PLAN_ID,
          path: rutaAusente,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'NOT_FOUND',
      );
      expect(createSignedUrlMock).toHaveBeenCalledTimes(1);
    });

    it('eliminarGuiaPlaneacion elimina de Storage, actualiza recursos_urls y bloquea rutas ajenas', async () => {
      const recurso = crearRecursoStorage();
      const enlace = {
        titulo: 'Video apoyo',
        url: 'https://aulaclara.edu.co/video',
      };
      const removeMock = vi.fn().mockResolvedValue({ error: null });

      const findMaybeSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: [enlace, recurso] }),
        error: null,
      });
      const updateSingle = vi.fn().mockResolvedValue({
        data: crearPlaneacionRow({ recursos_urls: [enlace] }),
        error: null,
      });
      const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
      const updateEqDocente = vi.fn().mockReturnValue({ select: updateSelect });
      const updateEqId = vi.fn().mockReturnValue({ eq: updateEqDocente });
      const updateMock = vi.fn().mockReturnValue({ eq: updateEqId });

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({ maybeSingle: findMaybeSingle }),
            }),
          }),
          update: updateMock,
        })),
        storage: {
          from: vi.fn(() => ({
            remove: removeMock,
          })),
        },
      } as unknown as SupabaseClient<Database>;

      const service = createPlaneacionService(client);
      const res = await service.eliminarGuiaPlaneacion({
        planeacionId: PLAN_ID,
        path: RUTA_VALIDA,
      });

      expect(removeMock).toHaveBeenCalledWith([RUTA_VALIDA]);
      expect(updateMock).toHaveBeenCalledWith({ recursos_urls: [enlace] });
      expect(res.pathEliminado).toBe(RUTA_VALIDA);

      await expect(
        service.eliminarGuiaPlaneacion({
          planeacionId: PLAN_ID,
          path: RUTA_AJENA_DOCENTE,
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'FORBIDDEN',
      );
      expect(removeMock).toHaveBeenCalledTimes(1);
    });

    it('seguridad extra: bloquea inyección de RecursoStorageGuia en crearPlaneacion/actualizarPlaneacion y filtra rutas en eliminarPlaneacion', async () => {
      const recursoPropio = crearRecursoStorage();
      const recursoNoExistente = crearRecursoStorage({
        path: `${DOCENTE_ID}/planeaciones/${PLAN_ID}/22222222-2222-4222-8222-222222222222-inyectado.pdf`,
      });

      // 1. crearPlaneacion rechaza con FORBIDDEN si intentan incluir RecursoStorageGuia
      const insertMock = vi.fn();
      const clientCrear = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({ insert: insertMock })),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientCrear).crearPlaneacion({
          asignacion_id: ASIGNACION_ID,
          fecha_clase: '2026-12-07',
          tema: 'Intento de inyección storage',
          recursos_urls: [recursoPropio],
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'FORBIDDEN',
      );
      expect(insertMock).not.toHaveBeenCalled();

      // 2. actualizarPlaneacion rechaza con FORBIDDEN si intentan inyectar un RecursoStorageGuia no existente
      const planUpdateMock = vi.fn();
      const clientActualizar = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn((table: string) => {
          if (table === 'carga_academica') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: crearCargaRow(),
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: crearPlaneacionRow({ recursos_urls: [recursoPropio] }),
                    error: null,
                  }),
                }),
              }),
            }),
            update: planUpdateMock,
          };
        }),
      } as unknown as SupabaseClient<Database>;

      await expect(
        createPlaneacionService(clientActualizar).actualizarPlaneacion({
          id: PLAN_ID,
          asignacion_id: ASIGNACION_ID,
          fecha_clase: '2026-12-07',
          tema: 'Tema actualizado',
          recursos_urls: [recursoPropio, recursoNoExistente],
        }),
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof DomainError && err.code === 'FORBIDDEN',
      );
      expect(planUpdateMock).not.toHaveBeenCalled();

      // 3. eliminarPlaneacion solo elimina de Storage rutas que pertenecen a datos.id de ese docente
      const removeStorageMock = vi.fn().mockResolvedValue({ error: null });
      const deleteDbEqDocente = vi.fn().mockResolvedValue({ error: null });
      const clientEliminar = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: DOCENTE_ID } },
            error: null,
          }),
        },
        from: vi.fn(() => ({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: crearPlaneacionRow({
                    recursos_urls: [
                      recursoPropio,
                      crearRecursoStorage({ path: RUTA_AJENA_DOCENTE }),
                      crearRecursoStorage({ path: RUTA_OTRA_PLANEACION }),
                      'https://aulaclara.edu.co/externo',
                    ],
                  }),
                  error: null,
                }),
              }),
            }),
          }),
          delete: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: deleteDbEqDocente,
            }),
          }),
        })),
        storage: {
          from: vi.fn(() => ({
            remove: removeStorageMock,
          })),
        },
      } as unknown as SupabaseClient<Database>;

      await createPlaneacionService(clientEliminar).eliminarPlaneacion({
        id: PLAN_ID,
      });

      expect(deleteDbEqDocente).toHaveBeenCalledWith('docente_id', DOCENTE_ID);
      expect(removeStorageMock).toHaveBeenCalledTimes(1);
      expect(removeStorageMock).toHaveBeenCalledWith([RUTA_VALIDA]);
    });
  });
});
