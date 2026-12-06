import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { OfflineQueue } from '@/shared/supabase/offlineQueue';
import type { Database, Tables } from '@/shared/supabase/types';
import {
  createObservadorService,
  encolarAnulacionObservacionOffline,
  encolarObservacionRapidaOffline,
} from '@/features/observador/services/observador.service';

const DOCENTE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ASIGNACION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ESTUDIANTE_ID = '11111111-1111-4111-8111-111111111111';
const OBS_ID = '55555555-5555-4555-8555-555555555555';

function crearObservacionMock(
  overrides: Partial<Tables<'observaciones'>> = {},
): Tables<'observaciones'> {
  return {
    id: OBS_ID,
    docente_id: DOCENTE_ID,
    asignacion_id: ASIGNACION_ID,
    estudiante_id: ESTUDIANTE_ID,
    fecha: '2026-12-06',
    categoria: 'CONVIVENCIA',
    nota_rapida: 'Colaboró activamente en equipo.',
    detalle_formal: null,
    revisada_en_pc: false,
    anulada: false,
    motivo_anulacion: null,
    created_at: '2026-12-06T14:00:00.000Z',
    ...overrides,
  };
}

function crearSupabaseObservadorMock(existente: Tables<'observaciones'> | null) {
  const getUserMock = vi.fn().mockResolvedValue({
    data: { user: { id: DOCENTE_ID } },
    error: null,
  });

  // findById: .from('observaciones').select('*').eq('id', id).eq('docente_id', docenteId).maybeSingle()
  const maybeSingleMock = vi.fn().mockResolvedValue({
    data: existente,
    error: null,
  });
  const findEqDocenteMock = vi.fn().mockReturnValue({
    maybeSingle: maybeSingleMock,
  });
  const findEqIdMock = vi.fn().mockReturnValue({
    eq: findEqDocenteMock,
  });
  const selectMock = vi.fn().mockReturnValue({
    eq: findEqIdMock,
  });

  // anular: .from('observaciones').update({ anulada: true, motivo_anulacion }).eq('id', id).eq('docente_id', docenteId).select().single()
  const anuladaRow = crearObservacionMock({
    anulada: true,
    motivo_anulacion: 'Error de registro',
  });
  const updateSingleMock = vi.fn().mockResolvedValue({
    data: anuladaRow,
    error: null,
  });
  const updateSelectMock = vi.fn().mockReturnValue({
    single: updateSingleMock,
  });
  const updateEqDocenteMock = vi.fn().mockReturnValue({
    select: updateSelectMock,
  });
  const updateEqIdMock = vi.fn().mockReturnValue({
    eq: updateEqDocenteMock,
  });
  const updateMock = vi.fn().mockReturnValue({
    eq: updateEqIdMock,
  });
  const deleteMock = vi.fn();

  const fromMock = vi.fn(() => ({
    select: selectMock,
    update: updateMock,
    delete: deleteMock,
  }));

  const client = {
    auth: { getUser: getUserMock },
    from: fromMock,
  } as unknown as SupabaseClient<Database>;

  return {
    client,
    anuladaRow,
    spies: {
      getUserMock,
      fromMock,
      updateMock,
      updateEqIdMock,
      updateEqDocenteMock,
      deleteMock,
    },
  };
}

describe('observador.service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('createObservadorService.anularObservacion', () => {
    it('realiza soft delete (.update con anulada: true y motivo_anulacion) encadenando docente_id y nunca llama delete()', async () => {
      const { client, anuladaRow, spies } = crearSupabaseObservadorMock(
        crearObservacionMock(),
      );
      const service = createObservadorService(client);

      const result = await service.anularObservacion({
        id: OBS_ID,
        motivo_anulacion: '  Error de registro  ',
      });

      expect(result).toEqual(anuladaRow);
      expect(spies.deleteMock).not.toHaveBeenCalled();
      expect(spies.updateMock).toHaveBeenCalledWith({
        anulada: true,
        motivo_anulacion: 'Error de registro',
      });
      expect(spies.updateEqIdMock).toHaveBeenCalledWith('id', OBS_ID);
      expect(spies.updateEqDocenteMock).toHaveBeenCalledWith(
        'docente_id',
        DOCENTE_ID,
      );
    });

    it('lanza error si la observación no existe o no pertenece al docente', async () => {
      const { client, spies } = crearSupabaseObservadorMock(null);
      const service = createObservadorService(client);

      await expect(
        service.anularObservacion({
          id: OBS_ID,
          motivo_anulacion: 'Duplicada',
        }),
      ).rejects.toThrow('La observación no existe o no pertenece al docente.');

      expect(spies.updateMock).not.toHaveBeenCalled();
      expect(spies.deleteMock).not.toHaveBeenCalled();
    });
  });

  describe('helpers offline del observador', () => {
    it('encolarObservacionRapidaOffline retorna null sin encolar cuando window es undefined (guarda SSR)', async () => {
      expect(typeof window).toBe('undefined');
      const enqueueMock = vi.fn();
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const id = await encolarObservacionRapidaOffline(
        {
          asignacion_id: ASIGNACION_ID,
          estudiante_id: ESTUDIANTE_ID,
          fecha: '2026-12-06',
          categoria: 'ACADEMICO',
          nota_rapida: ' Excelente exposición oral. ',
        },
        queueMock,
      );

      expect(id).toBeNull();
      expect(enqueueMock).not.toHaveBeenCalled();
    });

    it('encolarObservacionRapidaOffline encola insert en navegador simulado generando UUID optimista si falta', async () => {
      vi.stubGlobal('window', {});
      const enqueueMock = vi.fn().mockResolvedValue(undefined);
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const generatedId = await encolarObservacionRapidaOffline(
        {
          asignacion_id: ASIGNACION_ID,
          estudiante_id: ESTUDIANTE_ID,
          fecha: '2026-12-06',
          categoria: 'PARTICIPACION',
          nota_rapida: '  Participó activamente en clase.  ',
        },
        queueMock,
      );

      expect(typeof generatedId).toBe('string');
      expect(generatedId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(enqueueMock).toHaveBeenCalledWith({
        table: 'observaciones',
        op: 'insert',
        payload: {
          id: generatedId,
          asignacion_id: ASIGNACION_ID,
          estudiante_id: ESTUDIANTE_ID,
          fecha: '2026-12-06',
          categoria: 'PARTICIPACION',
          nota_rapida: 'Participó activamente en clase.',
          revisada_en_pc: false,
          anulada: false,
        },
      });
    });

    it('encolarAnulacionObservacionOffline respeta guarda SSR y encola update en navegador', async () => {
      const enqueueMock = vi.fn().mockResolvedValue(undefined);
      const queueMock = { enqueue: enqueueMock } as unknown as OfflineQueue;

      const ssrResult = await encolarAnulacionObservacionOffline(
        { id: OBS_ID, motivo_anulacion: 'Duplicada' },
        queueMock,
      );
      expect(ssrResult).toBe(false);
      expect(enqueueMock).not.toHaveBeenCalled();

      vi.stubGlobal('window', {});
      const browserResult = await encolarAnulacionObservacionOffline(
        { id: OBS_ID, motivo_anulacion: '  Duplicada  ' },
        queueMock,
      );
      expect(browserResult).toBe(true);
      expect(enqueueMock).toHaveBeenCalledWith({
        table: 'observaciones',
        op: 'update',
        payload: {
          id: OBS_ID,
          anulada: true,
          motivo_anulacion: 'Duplicada',
        },
      });
    });
  });
});
