import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';

type EstadoVacioOnboardingProps = {
  tieneGrupos: boolean;
  tieneEstudiantes: boolean;
};

export function EstadoVacioOnboarding({
  tieneGrupos,
  tieneEstudiantes,
}: EstadoVacioOnboardingProps) {
  const siguienteTab = !tieneGrupos
    ? 'grupos'
    : !tieneEstudiantes
      ? 'estudiantes'
      : 'materias';

  const textoBoton = !tieneGrupos
    ? 'Crear mi primer grupo'
    : !tieneEstudiantes
      ? 'Pegar lista de estudiantes'
      : 'Crear mi primera materia';

  return (
    <section className="rounded-xl border-2 border-dashed border-light-outline-variant bg-light-surface-container-low p-gutter-xl shadow-sm">
      <div className="max-w-2xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className="self-start inline-flex items-center rounded-full bg-light-primary-container px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-primary-container">
            Inicio rápido del salón
          </span>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Aún no tienes materias activas
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Configura tus clases de primaria en tres pasos simples para tener todo listo en tu celular y escritorio:
          </p>
        </div>

        <ol className="flex flex-col gap-gutter-md font-body text-body-lg text-light-on-surface">
          <li className="flex items-start gap-gutter-md">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-mono-sm ${
                tieneGrupos
                  ? 'bg-sync-green-bg text-on-sync-green-bg'
                  : 'bg-light-primary text-light-on-primary'
              }`}
            >
              01
            </span>
            <span>
              <strong>Crea tus grupos</strong> (por ejemplo,{' '}
              <span className="font-semibold">4°</span> o{' '}
              <span className="font-semibold">5°</span>).
            </span>
          </li>

          <li className="flex items-start gap-gutter-md">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-mono-sm ${
                tieneEstudiantes
                  ? 'bg-sync-green-bg text-on-sync-green-bg'
                  : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              02
            </span>
            <span>
              <strong>Pega la lista de estudiantes</strong> directo desde Excel o Word sin digitar uno por uno.
            </span>
          </li>

          <li className="flex items-start gap-gutter-md">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-light-surface-container font-mono text-mono-sm text-light-on-surface-variant">
              03
            </span>
            <span>
              <strong>Crea tus materias activas</strong> y elige un color para reconocer cada grado al instante.
            </span>
          </li>
        </ol>

        <div>
          <Link
            href={`/gestion?tab=${siguienteTab}`}
            className="inline-flex min-h-12 items-center justify-center gap-gutter-sm rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95"
          >
            <AulaIcon name="add" className="w-5 h-5" />
            <span>{textoBoton}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
