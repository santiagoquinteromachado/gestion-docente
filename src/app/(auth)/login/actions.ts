'use server';

import { redirect } from 'next/navigation';
import { LoginSchema } from '@/features/auth/schemas/login.schema';
import { createClient } from '@/shared/supabase/server';

export type LoginActionState = {
  error: string | null;
};

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const rawEmail = formData.get('email');
  const rawPassword = formData.get('password');

  const parsed = LoginSchema.safeParse({
    email: typeof rawEmail === 'string' ? rawEmail : '',
    password: typeof rawPassword === 'string' ? rawPassword : '',
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        'Revisa tu correo electrónico y contraseña.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    
    const mensajeLower = error.message.toLowerCase();
    if (
      mensajeLower.includes('invalid login credentials') ||
      mensajeLower.includes('invalid_credentials')
    ) {
      return {
        error:
          'Correo o contraseña incorrectos. Verifica tus datos e intenta de nuevo.',
      };
    }

    if (mensajeLower.includes('email not confirmed')) {
      return {
        error:
          'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada.',
      };
    }

    return {
      error:
        'No fue posible iniciar sesión en este momento. Intenta nuevamente.',
    };
  }

  redirect('/');
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
