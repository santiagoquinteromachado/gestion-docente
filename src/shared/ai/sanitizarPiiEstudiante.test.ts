import { describe, expect, it } from 'vitest';
import {
  MARCADOR_ESTUDIANTE,
  contieneNombreEstudiante,
  sanitizarPiiEstudiante,
} from '@/shared/ai/sanitizarPiiEstudiante';

describe('sanitizarPiiEstudiante (S5)', () => {
  it('reemplaza nombre completo, apellidos y nombres individuales sin importar mayúsculas ni tildes', () => {
    const nota =
      'sofia no trajo tarea, VALENTINA interrumpió y perez habló con Gómez. Sofía Valentina Pérez Gómez requiere apoyo.';

    const saneada = sanitizarPiiEstudiante(nota, 'Sofía Valentina Pérez Gómez');

    expect(saneada).toBe(
      `${MARCADOR_ESTUDIANTE} no trajo tarea, ${MARCADOR_ESTUDIANTE} interrumpió y ${MARCADOR_ESTUDIANTE} habló con ${MARCADOR_ESTUDIANTE}. ${MARCADOR_ESTUDIANTE} requiere apoyo.`,
    );
    expect(contieneNombreEstudiante(saneada, 'Sofía Valentina Pérez Gómez')).toBe(
      false,
    );
  });

  it('preserva fronteras de palabra Unicode sin corromper palabras ajenas con subcadenas del nombre', () => {
    const resultadoAna = sanitizarPiiEstudiante(
      'Ana participó mañana junto a la campana del salón.',
      'Ana',
    );
    expect(resultadoAna).toBe(
      `${MARCADOR_ESTUDIANTE} participó mañana junto a la campana del salón.`,
    );

    const resultadoLuz = sanitizarPiiEstudiante(
      'Luz presentó lectura andaluza con buena entonación.',
      'Luz',
    );
    expect(resultadoLuz).toBe(
      `${MARCADOR_ESTUDIANTE} presentó lectura andaluza con buena entonación.`,
    );
  });

  it('excluye conectores comunes (de, la, del, el, los) para no alterar el español normal', () => {
    const nota =
      'María de los Ángeles del Río entregó el trabajo de la clase con los compañeros del grupo.';

    const saneada = sanitizarPiiEstudiante(
      nota,
      'María de los Ángeles del Río',
    );

    expect(saneada).toBe(
      `${MARCADOR_ESTUDIANTE} entregó el trabajo de la clase con los compañeros del grupo.`,
    );
    expect(saneada).toContain(' de la ');
    expect(saneada).toContain(' los ');
    expect(saneada).toContain(' del ');
    expect(saneada).toContain(' el ');
  });

  it('colapsa repeticiones consecutivas del marcador, soporta aliasAdicionales y preserva saltos de línea y fechas YYYY-MM-DD', () => {
    const nota =
      'Fecha 2026-12-08:\nSofía Sofía dijo a Sofi que el 2026-12-09 entregaría la guía.\r\n\r\nSofía, Sofía cumplió.';

    const saneada = sanitizarPiiEstudiante(nota, 'Sofía Pérez', {
      aliasAdicionales: ['Sofi'],
    });

    expect(saneada).toBe(
      `Fecha 2026-12-08:\n${MARCADOR_ESTUDIANTE} dijo a ${MARCADOR_ESTUDIANTE} que el 2026-12-09 entregaría la guía.\n\n${MARCADOR_ESTUDIANTE} cumplió.`,
    );
    expect(saneada).toContain('2026-12-08');
    expect(saneada).toContain('2026-12-09');
    expect(saneada).toContain('\n');
  });

  it('redacta correos electrónicos, documentos explícitos y teléfonos de 7+ dígitos', () => {
    const nota =
      'Acudiente escribió desde acudiente.familia@colegio.edu.co, reportó CC 10203040 y TI 123456789, teléfono 3001234567 y fijo (601) 765-4321.';

    const saneada = sanitizarPiiEstudiante(nota, 'Mateo Rojas');

    expect(saneada).not.toContain('acudiente.familia@colegio.edu.co');
    expect(saneada).not.toContain('10203040');
    expect(saneada).not.toContain('123456789');
    expect(saneada).not.toContain('3001234567');
    expect(saneada).not.toContain('765-4321');
    expect(saneada).toContain('[correo redactado]');
    expect(saneada).toContain('[documento redactado]');
    expect(saneada).toContain('[teléfono redactado]');
  });

  it('contieneNombreEstudiante detecta variantes con o sin tildes y devuelve false tras sanitizar o ante palabras ajenas', () => {
    expect(
      contieneNombreEstudiante(
        'Observación sobre sofia perez en aula.',
        'Sofía Pérez',
      ),
    ).toBe(true);
    expect(
      contieneNombreEstudiante('Mañana suena la campana temprano.', 'Ana'),
    ).toBe(false);
    expect(contieneNombreEstudiante('Lectura andaluza en clase.', 'Luz')).toBe(
      false,
    );
    expect(contieneNombreEstudiante('', 'Sofía Pérez')).toBe(false);
    expect(contieneNombreEstudiante('Texto cualquiera', null)).toBe(false);

    const textoSaneado = sanitizarPiiEstudiante(
      'Sofía Pérez completó el taller.',
      'Sofía Pérez',
    );
    expect(contieneNombreEstudiante(textoSaneado, 'Sofía Pérez')).toBe(false);
  });
});
