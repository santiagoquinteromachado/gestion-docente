import { describe, expect, it } from 'vitest';
import {
  DomainError,
  isDomainError,
  toSafeUserMessage,
  type DomainErrorCode,
} from '@/shared/errors/DomainError';

describe('DomainError', () => {
  describe('construcción de DomainError', () => {
    it('asigna name, message y code DOMAIN_RULE por defecto', () => {
      const error = new DomainError('No se puede revisar una observación anulada.');

      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(DomainError);
      expect(error.name).toBe('DomainError');
      expect(error.message).toBe('No se puede revisar una observación anulada.');
      expect(error.code).toBe('DOMAIN_RULE');
    });

    it.each<DomainErrorCode>([
      'VALIDATION_ERROR',
      'UNAUTHORIZED',
      'FORBIDDEN',
      'NOT_FOUND',
      'CONFLICT',
      'DOMAIN_RULE',
    ])('preserva el código explícito %s', (code) => {
      const error = new DomainError('Mensaje controlado', code);

      expect(error.name).toBe('DomainError');
      expect(error.code).toBe(code);
      expect(error.message).toBe('Mensaje controlado');
    });
  });

  describe('isDomainError', () => {
    it('retorna true para instancias de DomainError y false para otros errores o valores', () => {
      expect(isDomainError(new DomainError('Regla violada'))).toBe(true);
      expect(isDomainError(new Error('Error técnico'))).toBe(false);
      expect(isDomainError(new TypeError('Tipo inválido'))).toBe(false);
      expect(
        isDomainError({
          name: 'DomainError',
          message: 'Objeto plano falso',
          code: 'DOMAIN_RULE',
        }),
      ).toBe(false);
      expect(isDomainError('Error en string')).toBe(false);
      expect(isDomainError(null)).toBe(false);
      expect(isDomainError(undefined)).toBe(false);
      expect(isDomainError(404)).toBe(false);
    });
  });

  describe('toSafeUserMessage', () => {
    const FALLBACK = 'No fue posible completar la operación. Intenta nuevamente.';

    it('retorna el mensaje del DomainError tal cual', () => {
      const error = new DomainError(
        'La planeación no existe o no pertenece al docente.',
        'NOT_FOUND',
      );

      expect(toSafeUserMessage(error, FALLBACK)).toBe(
        'La planeación no existe o no pertenece al docente.',
      );
    });

    it('traduce errores de unicidad PostgreSQL (23505) a un mensaje amigable', () => {
      const pgUniqueError = {
        code: '23505',
        message:
          'duplicate key value violates unique constraint "asistencias_unique_idx"',
        details: 'Key (asignacion_id, estudiante_id, fecha) already exists.',
      };

      expect(toSafeUserMessage(pgUniqueError, FALLBACK)).toBe(
        'Ya existe un registro igual en tu cuenta.',
      );
    });

    it('retorna el fallbackMessage ante Error genérico sin filtrar detalles técnicos', () => {
      const technicalError = new Error(
        'relation "public.planeaciones" violates RLS policy for user 1234-uuid',
      );

      const safeMessage = toSafeUserMessage(technicalError, FALLBACK);

      expect(safeMessage).toBe(FALLBACK);
      expect(safeMessage).not.toContain('RLS');
      expect(safeMessage).not.toContain('planeaciones');
    });

    it('retorna el fallbackMessage ante valores no-Error u otros códigos técnicos', () => {
      expect(toSafeUserMessage('stack trace crudo', FALLBACK)).toBe(FALLBACK);
      expect(toSafeUserMessage(null, FALLBACK)).toBe(FALLBACK);
      expect(toSafeUserMessage(undefined, FALLBACK)).toBe(FALLBACK);
      expect(toSafeUserMessage(500, FALLBACK)).toBe(FALLBACK);
      expect(
        toSafeUserMessage(
          { code: '42501', message: 'permission denied for table observaciones' },
          FALLBACK,
        ),
      ).toBe(FALLBACK);
    });
  });
});
