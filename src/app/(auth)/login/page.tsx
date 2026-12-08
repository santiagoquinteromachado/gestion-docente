import { LoginForm } from '@/features/auth/components/LoginForm';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { loginAction } from './actions';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-light-surface px-page-margin py-section text-light-on-surface">
      <div className="w-full max-w-md flex flex-col gap-gutter-xl">
        <div className="text-center flex flex-col items-center gap-gutter-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-brand-blue text-light-on-primary shadow-sm">
            <AulaIcon name="school" className="w-7 h-7" />
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Aula Clara
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Inicia sesión para gestionar tus grupos, estudiantes y materias de primaria.
          </p>
        </div>

        <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl shadow-sm">
          <LoginForm loginAction={loginAction} />
        </section>

        <p className="text-center font-body text-body-md text-light-on-surface-variant">
          Diseñado para uso rápido en aula con respaldo automático sin conexión.
        </p>
      </div>
    </main>
  );
}
