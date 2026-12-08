'use client';

import { useActionState, useState, type FormEvent } from 'react';
import { AulaIcon } from '@/shared/ui/AulaIcons';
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
      className="flex flex-col gap-gutter-lg"
    >
      {errorBanner ? (
        <div
          role="alert"
          className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-lg py-gutter-md font-body text-body-md font-medium text-on-absent-red-bg"
        >
          {errorBanner}
        </div>
      ) : null}

      <div className="flex flex-col gap-gutter-xs">
        <label
          htmlFor="login-email"
          className="font-label text-label-lg text-light-on-surface"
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
          className={`min-h-12 w-full rounded-md border bg-light-surface-container-low px-gutter-lg font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 transition-colors duration-state-change ${
            clientErrors.email
              ? 'border-absent-red focus:ring-2 focus:ring-absent-red/20'
              : 'border-light-outline-variant focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20'
          }`}
        />
        {clientErrors.email ? (
          <p className="font-label text-label-sm text-on-absent-red-bg">
            {clientErrors.email}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-gutter-xs">
        <label
          htmlFor="login-password"
          className="font-label text-label-lg text-light-on-surface"
        >
          Contraseña
        </label>
        <div className="flex gap-gutter-sm">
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
            className={`min-h-12 w-full rounded-md border bg-light-surface-container-low px-gutter-lg font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 transition-colors duration-state-change ${
              clientErrors.password
                ? 'border-absent-red focus:ring-2 focus:ring-absent-red/20'
                : 'border-light-outline-variant focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
            className="min-h-12 shrink-0 inline-flex items-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container px-gutter-md font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container-high"
          >
            <AulaIcon
              name={showPassword ? 'eye_off' : 'eye'}
              className="w-5 h-5 shrink-0"
            />
            <span className="hidden sm:inline">
              {showPassword ? 'Ocultar' : 'Ver'}
            </span>
          </button>
        </div>
        {clientErrors.password ? (
          <p className="font-label text-label-sm text-on-absent-red-bg">
            {clientErrors.password}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="min-h-12 w-full rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Ingresando...' : 'Entrar a Aula Clara'}
      </button>
    </form>
  );
}
