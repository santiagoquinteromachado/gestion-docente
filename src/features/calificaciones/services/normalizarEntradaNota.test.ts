import { describe, expect, it } from 'vitest';
import {
  MENSAJE_NOTA_INVALIDA,
  normalizarEntradaNota,
} from '@/features/calificaciones/services/calculoNotas';

describe('normalizarEntradaNota — atajos de captura rápida y validación (S6.1)', () => {
  it('acepta coma y punto decimal con o sin espacios alrededor', () => {
    const casos: Array<{
      entrada: string;
      valor: number;
      textoNormalizado: string;
    }> = [
      { entrada: '3,4', valor: 3.4, textoNormalizado: '3.4' },
      { entrada: '3.4', valor: 3.4, textoNormalizado: '3.4' },
      { entrada: '1,0', valor: 1.0, textoNormalizado: '1.0' },
      { entrada: '5,0', valor: 5.0, textoNormalizado: '5.0' },
      { entrada: ' 4,2 ', valor: 4.2, textoNormalizado: '4.2' },
    ];

    for (const caso of casos) {
      expect(normalizarEntradaNota(caso.entrada)).toEqual({
        ok: true,
        vacio: false,
        valor: caso.valor,
        textoNormalizado: caso.textoNormalizado,
      });
    }
  });

  it('normaliza enteros de 1 dígito del 1 al 5 a escala con 1 decimal', () => {
    for (let n = 1; n <= 5; n += 1) {
      expect(normalizarEntradaNota(String(n))).toEqual({
        ok: true,
        vacio: false,
        valor: n,
        textoNormalizado: `${n}.0`,
      });
    }
  });

  it('normaliza enteros de 2 dígitos entre 10 y 50 dividiendo por 10', () => {
    for (let n = 10; n <= 50; n += 1) {
      const esperado = n / 10;
      expect(normalizarEntradaNota(String(n))).toEqual({
        ok: true,
        vacio: false,
        valor: esperado,
        textoNormalizado: esperado.toFixed(1),
      });
    }

    expect(normalizarEntradaNota('10')).toEqual({
      ok: true,
      vacio: false,
      valor: 1.0,
      textoNormalizado: '1.0',
    });
    expect(normalizarEntradaNota('34')).toEqual({
      ok: true,
      vacio: false,
      valor: 3.4,
      textoNormalizado: '3.4',
    });
    expect(normalizarEntradaNota('50')).toEqual({
      ok: true,
      vacio: false,
      valor: 5.0,
      textoNormalizado: '5.0',
    });
    expect(normalizarEntradaNota(' 45 ')).toEqual({
      ok: true,
      vacio: false,
      valor: 4.5,
      textoNormalizado: '4.5',
    });
  });

  it('reconoce cadenas vacías o solo con espacios como vacio: true sin error', () => {
    for (const entrada of ['', '   ', '\t  \n']) {
      expect(normalizarEntradaNota(entrada)).toEqual({
        ok: true,
        vacio: true,
        valor: null,
        textoNormalizado: '',
      });
    }
  });

  it('rechaza valores fuera de rango o con formato inválido devolviendo MENSAJE_NOTA_INVALIDA', () => {
    const invalidos = [
      '0',
      '05',
      '00',
      '0.9',
      '5.1',
      '51',
      '99',
      '3.45',
      '3,45',
      'abc',
      '6',
      '-3',
      '3.',
      '.5',
      '100',
      '3..4',
      '3,4,5',
    ];

    for (const entrada of invalidos) {
      expect(normalizarEntradaNota(entrada)).toEqual({
        ok: false,
        vacio: false,
        error: MENSAJE_NOTA_INVALIDA,
      });
    }
  });
});
