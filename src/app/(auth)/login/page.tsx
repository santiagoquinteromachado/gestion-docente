import { LoginForm } from '@/features/auth/components/LoginForm';
import { loginAction } from './actions';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3B82F6] text-2xl font-bold text-white shadow-xs">
            MC
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Mis Clases
          </h1>
          <p className="text-base text-slate-600">
            Inicia sesión para gestionar tus grupos, estudiantes y materias de primaria.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <LoginForm loginAction={loginAction} />
        </section>

        <p className="text-center text-sm text-slate-600">
          Diseñado para uso rápido en aula con respaldo automático sin conexión.
        </p>
      </div>
    </main>
  );
}
