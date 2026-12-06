import Link from 'next/link';
import type { CargaConGrupoItem } from './types';

type TarjetaCargaAcademicaProps = {
  carga: CargaConGrupoItem;
  cantidadEstudiantes: number;
};

export function TarjetaCargaAcademica({
  carga,
  cantidadEstudiantes,
}: TarjetaCargaAcademicaProps) {
  const nombreGrupo = carga.grupo?.nombre ?? 'Sin grupo';
  const etiquetaEstudiantes =
    cantidadEstudiantes === 1
      ? '1 estudiante'
      : `${cantidadEstudiantes} estudiantes`;

  return (
    <article
      style={{ borderLeftColor: carga.color_hex }}
      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 border-l-[6px] bg-white p-5 shadow-xs transition-colors hover:border-slate-300"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-900">
            <span
              aria-hidden="true"
              style={{ backgroundColor: carga.color_hex }}
              className="h-3 w-3 shrink-0 rounded-full"
            />
            <span>{nombreGrupo}</span>
          </span>

          <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
            Activa
          </span>
        </div>

        <h3 className="text-xl font-bold leading-snug text-slate-900">
          {carga.materia}
        </h3>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between text-base text-slate-700">
          <span className="font-medium">{etiquetaEstudiantes}</span>
          {carga.grupo ? (
            <span className="text-sm font-medium text-slate-500">
              Año {carga.grupo.anio_lectivo}
            </span>
          ) : null}
        </div>

        <Link
          href={`/clase/${carga.id}`}
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#3B82F6] px-4 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
        >
          Entrar al salón
        </Link>
      </div>
    </article>
  );
}
