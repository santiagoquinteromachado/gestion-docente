'use client';

import { useActionState, useState, type FormEvent } from 'react';
import { LoginSchema } from '../schemas/login.schema';

export type LoginActionState = {
  error: string | null;
};

type LoginFormProps = {
  loginAction: (
    prevState: LoginActionState,
    formData: FormData,
  ) => Promise<LoginActionState>;
};

const INITIAL_STATE: LoginActionState = { error: null };

export function LoginForm({ loginAction }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [clientErrors, setClientErrors] = useState<{
    email?: string;
    password?: string;
    general?: string;
  }>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const parsed = LoginSchema.safeParse({ email, password });

    if (!parsed.success) {
      event.preventDefault();
      const nextErrors: { email?: string; password?: string; general?: string } =
        {};

      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'email' && !nextErrors.email) {
          nextErrors.email = issue.message;
        } else if (field === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        } else if (!nextErrors.general) {
          nextErrors.general = issue.message;
        }
      }

      setClientErrors(nextErrors);
      return;
    }

    setClientErrors({});
  }

  const errorBanner = clientErrors.general ?? state.error;

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5"
    >
      {errorBanner ? (
        <div
          role="alert"
          className="rounded-xl border border-[#EF4444] bg-red-50 px-4 py-3 text-base font-medium text-red-900"
        >
          {errorBanner}
        </div>
      ) : null}

      <div className="space-y-2">
        <label
          htmlFor="login-email"
          className="block text-base font-semibold text-slate-900"
        >
          Correo institucional o personal
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (clientErrors.email || clientErrors.general) {
              setClientErrors((prev) => ({
                ...prev,
                email: undefined,
                general: undefined,
              }));
            }
          }}
          placeholder="docente@escuela.edu"
          aria-invalid={Boolean(clientErrors.email)}
          className={`min-h-12 w-full rounded-xl border bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
            clientErrors.email
              ? 'border-[#EF4444] focus:ring-[#EF4444]/30'
              : 'border-slate-300 focus:border-[#3B82F6] focus:ring-[#3B82F6]/30'
          }`}
        />
        {clientErrors.email ? (
          <p className="text-sm font-medium text-[#EF4444]">
            {clientErrors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label
          htmlFor="login-password"
          className="block text-base font-semibold text-slate-900"
        >
          Contraseña
        </label>
        <div className="flex gap-2">
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (clientErrors.password || clientErrors.general) {
                setClientErrors((prev) => ({
                  ...prev,
                  password: undefined,
                  general: undefined,
                }));
              }
            }}
            placeholder="Mínimo 6 caracteres"
            aria-invalid={Boolean(clientErrors.password)}
            className={`min-h-12 w-full rounded-xl border bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              clientErrors.password
                ? 'border-[#EF4444] focus:ring-[#EF4444]/30'
                : 'border-slate-300 focus:border-[#3B82F6] focus:ring-[#3B82F6]/30'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="min-h-12 shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-4 text-base font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
          >
            {showPassword ? 'Ocultar' : 'Ver'}
          </button>
        </div>
        {clientErrors.password ? (
          <p className="text-sm font-medium text-[#EF4444]">
            {clientErrors.password}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-12 w-full rounded-xl bg-[#3B82F6] px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/50 disabled:cursor-not-allowed disabled:bg-blue-300"
      >
        {isPending ? 'Ingresando...' : 'Entrar a Mis Clases'}
      </button>
    </form>
  );
}
