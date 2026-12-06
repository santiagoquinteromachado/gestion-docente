import { describe, expect, it } from 'vitest';
import { GrupoSchema } from '@/features/carga-academica/schemas/grupo.schema';
import {
  CambiarEstadoCargaSchema,
  CargaAcademicaSchema,
} from '@/features/carga-academica/schemas/carga.schema';
import {
  ImportarEstudiantesPayloadSchema,
  ListaImportacionSchema,
} from '@/features/carga-academica/schemas/importar-estudiantes.schema';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('GrupoSchema', () => {
  it('valida un grupo completo aplicando trim al nombre', () => {
    const result = GrupoSchema.safeParse({
      nombre: '  4° Primaria A  ',
      anio_lectivo: 2027,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        nombre: '4° Primaria A',
        anio_lectivo: 2027,
      });
    }
  });

  it('asigna 2026 como año lectivo por defecto cuando no se envía', () => {
    const result = GrupoSchema.safeParse({
      nombre: '5° B',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.anio_lectivo).toBe(2026);
    }
  });

  it.each(['', '   '])('rechaza nombre vacío o solo espacios: %j', (nombre) => {
    const result = GrupoSchema.safeParse({
      nombre,
      anio_lectivo: 2026,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['nombre']);
    }
  });

  it('rechaza nombre mayor a 50 caracteres y acepta exactamente 50', () => {
    const exacto = GrupoSchema.safeParse({
      nombre: 'A'.repeat(50),
      anio_lectivo: 2026,
    });
    expect(exacto.success).toBe(true);

    const excedido = GrupoSchema.safeParse({
      nombre: 'A'.repeat(51),
      anio_lectivo: 2026,
    });
    expect(excedido.success).toBe(false);
    if (!excedido.success) {
      expect(excedido.error.issues[0]?.path).toEqual(['nombre']);
    }
  });

  it.each([2019, 2101, 2026.5, '2026'])(
    'rechaza año lectivo fuera de rango, decimal o no numérico: %j',
    (anio) => {
      const result = GrupoSchema.safeParse({
        nombre: '3° A',
        anio_lectivo: anio,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['anio_lectivo']);
      }
    },
  );

  it('acepta los límites de año lectivo 2020 y 2100', () => {
    expect(
      GrupoSchema.safeParse({ nombre: '1° A', anio_lectivo: 2020 }).success,
    ).toBe(true);
    expect(
      GrupoSchema.safeParse({ nombre: '1° A', anio_lectivo: 2100 }).success,
    ).toBe(true);
  });
});

describe('CargaAcademicaSchema', () => {
  it('valida una carga académica válida y limpia espacios', () => {
    const result = CargaAcademicaSchema.safeParse({
      grupo_id: VALID_UUID,
      materia: '  Matemáticas  ',
      color_hex: ' #10b981 ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        grupo_id: VALID_UUID,
        materia: 'Matemáticas',
        color_hex: '#10b981',
      });
    }
  });

  it('asigna #3B82F6 como color_hex por defecto', () => {
    const result = CargaAcademicaSchema.safeParse({
      grupo_id: VALID_UUID,
      materia: 'Lengua Castellana',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.color_hex).toBe('#3B82F6');
    }
  });

  it.each(['no-es-uuid', '1234', '550e8400-e29b-41d4-a716-44665544000Z'])(
    'rechaza grupo_id con UUID malformado: %s',
    (grupoId) => {
      const result = CargaAcademicaSchema.safeParse({
        grupo_id: grupoId,
        materia: 'Ciencias Naturales',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['grupo_id']);
      }
    },
  );

  it.each(['3B82F6', '#FFF', '#GGGGGG', '#1234567', 'azul'])(
    'rechaza color_hex inválido: %s',
    (color) => {
      const result = CargaAcademicaSchema.safeParse({
        grupo_id: VALID_UUID,
        materia: 'Artística',
        color_hex: color,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['color_hex']);
      }
    },
  );

  it.each(['', 'A', '  M  '])(
    'rechaza materia con menos de 2 caracteres: %j',
    (materia) => {
      const result = CargaAcademicaSchema.safeParse({
        grupo_id: VALID_UUID,
        materia,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['materia']);
      }
    },
  );

  it('rechaza materia mayor a 100 caracteres', () => {
    const result = CargaAcademicaSchema.safeParse({
      grupo_id: VALID_UUID,
      materia: 'M'.repeat(101),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['materia']);
    }
  });
});

describe('CambiarEstadoCargaSchema', () => {
  it('acepta UUID válido y booleano activa true/false', () => {
    expect(
      CambiarEstadoCargaSchema.safeParse({ id: VALID_UUID, activa: false })
        .success,
    ).toBe(true);
    expect(
      CambiarEstadoCargaSchema.safeParse({ id: VALID_UUID, activa: true })
        .success,
    ).toBe(true);
  });

  it('rechaza UUID malformado, estado no booleano o campos faltantes', () => {
    const uuidMalo = CambiarEstadoCargaSchema.safeParse({
      id: 'invalido',
      activa: true,
    });
    expect(uuidMalo.success).toBe(false);

    const estadoString = CambiarEstadoCargaSchema.safeParse({
      id: VALID_UUID,
      activa: 'false',
    });
    expect(estadoString.success).toBe(false);

    const faltante = CambiarEstadoCargaSchema.safeParse({ id: VALID_UUID });
    expect(faltante.success).toBe(false);
  });
});

describe('ListaImportacionSchema', () => {
  it('acepta una lista válida y aplica trim a los nombres', () => {
    const result = ListaImportacionSchema.safeParse([
      { numero_lista: 1, nombre_completo: '  Sofía Martínez  ' },
      { numero_lista: 2, nombre_completo: 'Mateo Ñúñez' },
    ]);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual([
        { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
        { numero_lista: 2, nombre_completo: 'Mateo Ñúñez' },
      ]);
    }
  });

  it('rechaza un arreglo vacío', () => {
    const result = ListaImportacionSchema.safeParse([]);

    expect(result.success).toBe(false);
  });

  it.each(['', 'Jo', '  Al  '])(
    'rechaza nombre_completo con menos de 3 caracteres: %j',
    (nombre) => {
      const result = ListaImportacionSchema.safeParse([
        { numero_lista: 1, nombre_completo: nombre },
      ]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual([0, 'nombre_completo']);
      }
    },
  );

  it.each([0, -1, 1.5, '1'])(
    'rechaza numero_lista <= 0, no entero o no numérico: %j',
    (numeroLista) => {
      const result = ListaImportacionSchema.safeParse([
        { numero_lista: numeroLista, nombre_completo: 'Valentina Gómez' },
      ]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual([0, 'numero_lista']);
      }
    },
  );

  it('rechaza números de lista duplicados indicando la fila duplicada', () => {
    const result = ListaImportacionSchema.safeParse([
      { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
      { numero_lista: 2, nombre_completo: 'Mateo Rojas' },
      { numero_lista: 2, nombre_completo: 'Lucía Fernández' },
    ]);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual([2, 'numero_lista']);
      expect(result.error.issues[0]?.message).toContain('2');
    }
  });
});

describe('ImportarEstudiantesPayloadSchema', () => {
  it('valida payload con grupo_id UUID y lista válida, y rechaza UUID inválido', () => {
    const ok = ImportarEstudiantesPayloadSchema.safeParse({
      grupo_id: VALID_UUID,
      estudiantes: [{ numero_lista: 1, nombre_completo: 'Camila Torres' }],
    });
    expect(ok.success).toBe(true);

    const badUuid = ImportarEstudiantesPayloadSchema.safeParse({
      grupo_id: 'grupo-1',
      estudiantes: [{ numero_lista: 1, nombre_completo: 'Camila Torres' }],
    });
    expect(badUuid.success).toBe(false);
  });
});
