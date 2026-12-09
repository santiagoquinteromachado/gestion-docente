import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import type {
  CategoriaObservacionUI,
  ObservacionBandejaItem,
} from './types';

const CATEGORIA_META: Record<
  CategoriaObservacionUI,
  { label: string; badgeClass: string }
> = {
  TAREA: {
    label: 'Tarea',
    badgeClass: 'bg-pending-amber-bg text-on-pending-amber-bg',
  },
  CONVIVENCIA: {
    label: 'Convivencia',
    badgeClass:
      'bg-light-secondary-container text-light-on-secondary-container',
  },
  PARTICIPACION: {
    label: 'Participación',
    badgeClass: 'bg-light-primary-container text-light-on-primary-container',
  },
  ACADEMICO: {
    label: 'Académico',
    badgeClass: 'bg-subject-sci-bg text-on-subject-sci-bg',
  },
  OTRO: {
    label: 'Otro',
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
  },
};

function formatearFechaCorta(fecha: string): string {
  if (!esFechaAulaValida(fecha)) {
    return fecha;
  }
  const texto = formatearFechaAulaLegible(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type BandejaPendientesPanelProps = {
  observaciones: ObservacionBandejaItem[];
  totalPendientes: number;
  onCerrar?: () => void;
};

export function BandejaPendientesPanel({
  observaciones,
  totalPendientes,
  onCerrar,
}: BandejaPendientesPanelProps) {
  const pendientes = observaciones.filter(
    (obs) => !obs.revisada_en_pc && !obs.anulada,
  );
  const hayPendientes = totalPendientes > 0;

  return (
    <div className="flex flex-col gap-gutter-lg h-full">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex items-center gap-gutter-xs">
            <AulaIcon
              name="inbox"
              className="w-5 h-5 text-light-primary shrink-0"
            />
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Bandeja de pendientes
            </h2>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Notas rápidas capturadas en clase listas para formalizar en PC.
          </p>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <span
            className={`inline-flex items-center rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm whitespace-nowrap shrink-0 tabular-nums ${
              hayPendientes
                ? 'bg-pending-amber-bg text-on-pending-amber-bg'
                : 'bg-sync-green-bg text-on-sync-green-bg'
            }`}
          >
            {hayPendientes ? `${totalPendientes} por revisar` : 'Al día'}
          </span>

          {onCerrar ? (
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Ocultar bandeja de pendientes"
              title="Ocultar bandeja de pendientes"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change"
            >
              <AulaIcon name="close" className="w-5 h-5" />
            </button>
          ) : null}
        </div>
      </div>

      {!hayPendientes || pendientes.length === 0 ? (
        <div className="rounded-lg border border-sync-green/30 bg-sync-green-bg p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-on-sync-green-bg">
            <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
            <p className="font-headline text-title-md">
              Todas tus observaciones han sido revisadas
            </p>
          </div>
          <p className="font-body text-body-md text-on-sync-green-bg/90">
            Cuando anotes nuevas observaciones rápidas desde el salón, aparecerán aquí para completar su detalle formal.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm overflow-y-auto pr-gutter-xs">
          {pendientes.map((obs) => {
            const numeroLista = obs.estudiante
              ? String(obs.estudiante.numero_lista).padStart(2, '0')
              : '--';
            const nombreEstudiante =
              obs.estudiante?.nombre_completo ?? 'Estudiante del grupo';
            const materia = obs.carga?.materia ?? 'Materia';
            const grupoNombre = obs.carga?.grupo?.nombre ?? 'Grupo';
            const meta = CATEGORIA_META[obs.categoria];

            return (
              <article
                key={obs.id}
                className="rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-gutter-xs">
                  <div className="flex items-center gap-gutter-xs min-w-0 flex-1">
                    <span className="font-mono text-mono-sm font-semibold text-light-on-primary-container bg-light-primary-container px-gutter-sm py-0.5 rounded-sm tabular-nums shrink-0">
                      #{numeroLista}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface truncate">
                      {nombreEstudiante}
                    </h3>
                  </div>

                  <span
                    className={`font-label text-label-sm px-gutter-sm py-0.5 rounded-full shrink-0 ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-0.5 font-label text-label-sm text-light-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    {obs.carga?.color_hex ? (
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: obs.carga.color_hex }}
                        className="w-2 h-2 rounded-full shrink-0"
                      />
                    ) : null}
                    <span className="truncate">
                      {materia} · {grupoNombre}
                    </span>
                  </span>
                </div>

                <p className="font-body text-body-md text-light-on-surface line-clamp-3 text-pretty">
                  {obs.nota_rapida}
                </p>

                <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/70">
                  <time className="font-label text-label-sm text-light-on-surface-variant truncate">
                    {formatearFechaCorta(obs.fecha)}
                  </time>
                  <Link
                    href={`/pendientes?seleccionar=${obs.id}`}
                    className="min-h-[44px] inline-flex items-center justify-center rounded-md bg-light-primary-container px-gutter-md font-label text-label-lg text-light-on-primary-container transition-colors duration-state-change hover:opacity-90 shrink-0"
                  >
                    Formalizar
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-auto pt-gutter-sm border-t border-light-outline-variant">
        <Link
          href="/pendientes"
          className="min-h-12 w-full inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-surface-container"
        >
          <span>Abrir bandeja completa</span>
        </Link>
      </div>
    </div>
  );
}
