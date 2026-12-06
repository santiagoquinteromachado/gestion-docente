import { describe, expect, it } from 'vitest';
import { LoginSchema } from '@/features/auth/schemas/login.schema';

describe('LoginSchema', () => {
  it('acepta credenciales válidas y aplica trim en el email', () => {
    const result = LoginSchema.safeParse({
      email: '  docente@colegio.edu.co  ',
      password: 'password123',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        email: 'docente@colegio.edu.co',
        password: 'password123',
      });
    }
  });

  it('acepta una contraseña exactamente de 6 caracteres', () => {
    const result = LoginSchema.safeParse({
      email: 'profe@escuela.org',
      password: '123456',
    });

    expect(result.success).toBe(true);
  });

  it.each(['correo-sin-arroba', 'docente@', '@colegio.edu.co', 'a b@c.com'])(
    'rechaza email con formato inválido: %s',
    (emailInvalido) => {
      const result = LoginSchema.safeParse({
        email: emailInvalido,
        password: 'password123',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['email']);
      }
    },
  );

  it.each(['', '   '])('rechaza email vacío o solo espacios: %j', (emailVacio) => {
    const result = LoginSchema.safeParse({
      email: emailVacio,
      password: 'password123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['email']);
    }
  });

  it.each(['', '123', '12345'])(
    'rechaza contraseña menor a 6 caracteres: %j',
    (passwordCorta) => {
      const result = LoginSchema.safeParse({
        email: 'docente@colegio.edu.co',
        password: passwordCorta,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['password']);
      }
    },
  );

  it('rechaza campos faltantes o tipos inválidos', () => {
    const sinCampos = LoginSchema.safeParse({});
    expect(sinCampos.success).toBe(false);
    if (!sinCampos.success) {
      const paths = sinCampos.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain('email');
      expect(paths).toContain('password');
    }

    const tiposIncorrectos = LoginSchema.safeParse({
      email: 12345,
      password: null,
    });
    expect(tiposIncorrectos.success).toBe(false);

    const entradaNula = LoginSchema.safeParse(undefined);
    expect(entradaNula.success).toBe(false);
  });
});
