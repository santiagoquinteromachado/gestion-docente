'use client';

type EstadoVacioOnboardingProps = {
  tieneGrupos: boolean;
  tieneEstudiantes: boolean;
  onIrAConfiguracion: (paso: 'grupos' | 'estudiantes' | 'materias') => void;
};

export function EstadoVacioOnboarding({
  tieneGrupos,
  tieneEstudiantes,
  onIrAConfiguracion,
}: EstadoVacioOnboardingProps) {
  const siguientePaso: 'grupos' | 'estudiantes' | 'materias' = !tieneGrupos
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
    <section className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 shadow-xs sm:p-8">
      <div className="max-w-2xl space-y-5">
        <div className="space-y-2">
          <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-[#3B82F6]">
            Inicio rápido del salón
          </span>
          <h2 className="text-2xl font-bold text-slate-900">
            Aún no tienes materias activas
          </h2>
          <p className="text-base leading-relaxed text-slate-700">
            Configura tus clases de primaria en tres pasos simples para tener todo listo en tu celular y escritorio:
          </p>
        </div>

        <ol className="space-y-3 text-base text-slate-800">
          <li className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                tieneGrupos
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-[#3B82F6] text-white'
              }`}
            >
              1
            </span>
            <span>
              <strong>Crea tus grupos</strong> (por ejemplo,{' '}
              <span className="font-semibold">4°</span> o{' '}
              <span className="font-semibold">5°</span>).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                tieneEstudiantes
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-slate-200 text-slate-800'
              }`}
            >
              2
            </span>
            <span>
              <strong>Pega la lista de estudiantes</strong> directo desde Excel o Word sin digitar uno por uno.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-bold text-slate-800">
              3
            </span>
            <span>
              <strong>Crea tus materias activas</strong> y elige un color distinto para reconocer cada grado al instante.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={() => onIrAConfiguracion(siguientePaso)}
          className="min-h-12 rounded-xl bg-[#3B82F6] px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
        >
          {textoBoton}
        </button>
      </div>
    </section>
  );
}
