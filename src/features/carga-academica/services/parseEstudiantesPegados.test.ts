import { describe, expect, it } from 'vitest';
import { parseEstudiantesPegados } from '@/features/carga-academica/services/parseEstudiantesPegados';

describe('parseEstudiantesPegados', () => {
  it('ignora líneas vacías al inicio, medio y final y numera secuencialmente', () => {
    const texto =
      '\n\n   \r\nSofía Martínez\r\n\r\n   \nMateo Rojas\n\nValentina Gómez\r\n  \n';

    const resultado = parseEstudiantesPegados(texto);

    expect(resultado.esValido).toBe(true);
    expect(resultado.errores).toEqual([]);
    expect(resultado.estudiantesValidos).toEqual([
      { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
      { numero_lista: 2, nombre_completo: 'Mateo Rojas' },
      { numero_lista: 3, nombre_completo: 'Valentina Gómez' },
    ]);
    expect(resultado.filas).toHaveLength(3);
    expect(resultado.filas.every((fila) => fila.valido)).toBe(true);
  });

  it('normaliza espacios múltiples internos/externos y tabulaciones copiadas de Excel', () => {
    const texto = [
      '1\tSofía Martínez',
      '  Juan   Pérez  ',
      '2\t\tMaría\tFernanda   López',
    ].join('\n');

    const resultado = parseEstudiantesPegados(texto);

    expect(resultado.esValido).toBe(true);
    expect(resultado.estudiantesValidos).toEqual([
      { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
      { numero_lista: 2, nombre_completo: 'Juan Pérez' },
      { numero_lista: 3, nombre_completo: 'María Fernanda López' },
    ]);
  });

  it('remueve prefijos de numeración y viñetas provenientes de Excel o Word', () => {
    const texto = [
      '01. Sofía',
      '2) Mateo',
      '3 - Valentina',
      '• Lucía',
      '4: Alejandro',
      '- Camila',
      '* Sebastián',
    ].join('\n');

    const resultado = parseEstudiantesPegados(texto);

    expect(resultado.esValido).toBe(true);
    expect(resultado.estudiantesValidos).toEqual([
      { numero_lista: 1, nombre_completo: 'Sofía' },
      { numero_lista: 2, nombre_completo: 'Mateo' },
      { numero_lista: 3, nombre_completo: 'Valentina' },
      { numero_lista: 4, nombre_completo: 'Lucía' },
      { numero_lista: 5, nombre_completo: 'Alejandro' },
      { numero_lista: 6, nombre_completo: 'Camila' },
      { numero_lista: 7, nombre_completo: 'Sebastián' },
    ]);
  });

  it('detecta nombres menores a 3 caracteres por fila y marca esValido en false', () => {
    const texto = ['1. Sofía Martínez', '2. Jo', '• Al', '4) Mateo Ruiz'].join(
      '\n',
    );

    const resultado = parseEstudiantesPegados(texto);

    expect(resultado.esValido).toBe(false);
    expect(resultado.filas).toHaveLength(4);

    expect(resultado.filas[0]?.valido).toBe(true);
    expect(resultado.filas[1]).toMatchObject({
      numero_lista: 2,
      nombre_completo: 'Jo',
      linea_original: '2. Jo',
      valido: false,
    });
    expect(resultado.filas[1]?.error).toBeTruthy();

    expect(resultado.filas[2]).toMatchObject({
      numero_lista: 3,
      nombre_completo: 'Al',
      linea_original: '• Al',
      valido: false,
    });
    expect(resultado.filas[3]?.valido).toBe(true);

    expect(resultado.estudiantesValidos).toEqual([
      { numero_lista: 1, nombre_completo: 'Sofía Martínez' },
      { numero_lista: 4, nombre_completo: 'Mateo Ruiz' },
    ]);
    expect(resultado.errores.length).toBeGreaterThanOrEqual(2);
  });

  it.each(['', '   ', '\n\r\n  \t  \n'])(
    'rechaza entrada vacía o solo con espacios/líneas vacías: %j',
    (entradaVacia) => {
      const resultado = parseEstudiantesPegados(entradaVacia);

      expect(resultado.esValido).toBe(false);
      expect(resultado.filas).toEqual([]);
      expect(resultado.estudiantesValidos).toEqual([]);
      expect(resultado.errores.length).toBeGreaterThan(0);
    },
  );

  it('preserva tildes, diéresis y eñes del español', () => {
    const texto = [
      '1. Sofía Ñandú Núñez',
      '2) José María Güell Pérez',
      '3 - ÁNGEL ÍÑIGO ÚBEDA',
    ].join('\n');

    const resultado = parseEstudiantesPegados(texto);

    expect(resultado.esValido).toBe(true);
    expect(resultado.estudiantesValidos).toEqual([
      { numero_lista: 1, nombre_completo: 'Sofía Ñandú Núñez' },
      { numero_lista: 2, nombre_completo: 'José María Güell Pérez' },
      { numero_lista: 3, nombre_completo: 'ÁNGEL ÍÑIGO ÚBEDA' },
    ]);
  });
});
