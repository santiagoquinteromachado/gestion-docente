'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import { useEstadoConexion } from '@/shared/ui/useEstadoConexion';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import {
  AnularObservacionSchema,
  RevisarObservacionPcSchema,
} from '../schemas/observacion.schema';
import type {
  BandejaPcAcciones,
  CategoriaObservacionUI,
  MateriaBandejaItem,
  ObservacionBandejaItem,
} from './types';

type TabBandeja = 'pendientes' | 'formalizadas';

const CATEGORIAS_OPCIONES: ReadonlyArray<{
  value: CategoriaObservacionUI;
  label: string;
  badgeClass: string;
}> = [
  {
    value: 'TAREA',
    label: 'Tarea',
    badgeClass: 'bg-pending-amber-bg text-on-pending-amber-bg',
  },
  {
    value: 'CONVIVENCIA',
    label: 'Convivencia',
    badgeClass:
      'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    value: 'PARTICIPACION',
    label: 'Participación',
    badgeClass: 'bg-light-primary-container text-light-on-primary-container',
  },
  {
    value: 'ACADEMICO',
    label: 'Académico',
    badgeClass: 'bg-subject-sci-bg text-on-subject-sci-bg',
  },
  {
    value: 'OTRO',
    label: 'Otro',
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
  },
];

const CATEGORIA_MAP = new Map(
  CATEGORIAS_OPCIONES.map((item) => [item.value, item]),
);

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatearFechaLegible(fecha: string): string {
  if (!esFechaAulaValida(fecha)) {
    return fecha;
  }
  const texto = formatearFechaAulaLegible(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type TarjetaRevisionPcProps = {
  observacion: ObservacionBandejaItem;
  resaltada: boolean;
  acciones: BandejaPcAcciones;
  onActualizada: (
    actualizada: {
      id: string;
      detalle_formal: string | null;
      revisada_en_pc: boolean;
      categoria: CategoriaObservacionUI;
    },
    mensaje: string,
  ) => void;
  onAnulada: (id: string) => void;
};

function TarjetaRevisionPc({
  observacion,
  resaltada,
  acciones,
  onActualizada,
  onAnulada,
}: TarjetaRevisionPcProps) {
  const [categoria, setCategoria] = useState<CategoriaObservacionUI>(
    observacion.categoria,
  );
  const [detalleFormal, setDetalleFormal] = useState<string>(
    observacion.detalle_formal ?? '',
  );
  const [tocado, setTocado] = useState(false);
  const [guardandoModo, setGuardandoModo] = useState<
    'revisar' | 'borrador' | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackOk, setFeedbackOk] = useState<string | null>(null);
  const [generandoIa, setGenerandoIa] = useState(false);
  const [errorIa, setErrorIa] = useState<string | null>(null);
  const [avisoIa, setAvisoIa] = useState<string | null>(null);

  const enLinea = useEstadoConexion();

  const [anulando, setAnulando] = useState(false);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [tocadoAnulacion, setTocadoAnulacion] = useState(false);
  const [procesandoAnulacion, setProcesandoAnulacion] = useState(false);
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null);

  const validacionRevision = RevisarObservacionPcSchema.safeParse({
    id: observacion.id,
    detalle_formal: detalleFormal,
    revisada_en_pc: true,
    categoria,
  });

  const errorDetalle = !validacionRevision.success
    ? validacionRevision.error.issues[0]?.message ??
      'El detalle formal debe tener al menos 10 caracteres.'
    : null;

  const validacionAnulacion = anulando
    ? AnularObservacionSchema.safeParse({
        id: observacion.id,
        motivo_anulacion: motivoAnulacion,
      })
    : null;

  const errorMotivoAnulacion =
    validacionAnulacion && !validacionAnulacion.success
      ? validacionAnulacion.error.issues[0]?.message ??
        'Indica un motivo válido para anular la observación.'
      : null;

  const numeroLista = observacion.estudiante
    ? String(observacion.estudiante.numero_lista).padStart(2, '0')
    : '--';
  const nombreEstudiante =
    observacion.estudiante?.nombre_completo ?? 'Estudiante del grupo';
  const materia = observacion.carga?.materia ?? 'Materia';
  const grupoNombre = observacion.carga?.grupo?.nombre ?? 'Grupo';
  const metaCategoria = CATEGORIA_MAP.get(categoria);

  function copiarNotaRapidaAlDetalle() {
    setDetalleFormal((prev) => {
      const actual = prev.trim();
      if (actual.length === 0) {
        return observacion.nota_rapida;
      }
      if (actual.includes(observacion.nota_rapida)) {
        return prev;
      }
      return `${observacion.nota_rapida}\n\n${prev}`;
    });
    setTocado(true);
    setErrorMsg(null);
    setFeedbackOk(null);
    setErrorIa(null);
    setAvisoIa(null);
  }

  async function solicitarSugerenciaIa() {
    if (!enLinea || guardandoModo !== null || procesandoAnulacion || generandoIa) {
      return;
    }

    setErrorIa(null);
    setAvisoIa(null);
    setErrorMsg(null);
    setFeedbackOk(null);
    setGenerandoIa(true);

    try {
      const resultado = await acciones.sugerirDetalleFormalIa({
        id: observacion.id,
        categoria,
        borrador_actual:
          detalleFormal.trim().length > 0 ? detalleFormal : undefined,
      });

      if (!resultado.ok) {
        setErrorIa(resultado.error);
        return;
      }

      setDetalleFormal(resultado.data.sugerencia);
      setTocado(true);
      setAvisoIa(
        'Borrador sugerido por IA. Revisa, ajusta si es necesario y confirma manualmente antes de guardar.',
      );
    } catch {
      setErrorIa('No fue posible mejorar la redacción en este momento.');
    } finally {
      setGenerandoIa(false);
    }
  }

  async function guardarRevision(revisadaEnPc: boolean) {
    setTocado(true);
    setErrorMsg(null);
    setFeedbackOk(null);

    const parsed = RevisarObservacionPcSchema.safeParse({
      id: observacion.id,
      detalle_formal: detalleFormal,
      revisada_en_pc: revisadaEnPc,
      categoria,
    });

    if (!parsed.success) {
      return;
    }

    setGuardandoModo(revisadaEnPc ? 'revisar' : 'borrador');
    try {
      const resultado = await acciones.revisarObservacionPc(parsed.data);
      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      const mensaje =
        resultado.message ??
        (revisadaEnPc
          ? 'Observación formalizada y marcada como revisada.'
          : 'Borrador guardado correctamente.');

      setFeedbackOk(mensaje);
      onActualizada(resultado.data, mensaje);
    } finally {
      setGuardandoModo(null);
    }
  }

  async function confirmarAnulacion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTocadoAnulacion(true);
    setErrorAnulacion(null);

    const parsed = AnularObservacionSchema.safeParse({
      id: observacion.id,
      motivo_anulacion: motivoAnulacion,
    });

    if (!parsed.success) {
      return;
    }

    setProcesandoAnulacion(true);
    try {
      const resultado = await acciones.anularObservacion(parsed.data);
      if (!resultado.ok) {
        setErrorAnulacion(resultado.error);
        return;
      }

      onAnulada(observacion.id);
    } finally {
      setProcesandoAnulacion(false);
    }
  }

  const ocupado = guardandoModo !== null || procesandoAnulacion || generandoIa;

  return (
    <article
      id={`obs-${observacion.id}`}
      className={`rounded-xl border bg-light-surface-container-low p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md transition-shadow duration-state-change ${
        resaltada
          ? 'border-brand-blue ring-2 ring-brand-blue/25'
          : 'border-light-outline-variant'
      }`}
    >
      {/* Cabecera de estudiante y estado */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-light-primary-container px-gutter-sm font-mono text-mono-sm font-semibold text-light-on-primary-container tabular-nums">
              #{numeroLista}
            </span>
            <h3 className="font-headline text-title-lg text-light-on-surface">
              {nombreEstudiante}
            </h3>
            {metaCategoria ? (
              <span
                className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${metaCategoria.badgeClass}`}
              >
                {metaCategoria.label}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs font-label text-label-sm text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              {observacion.carga?.color_hex ? (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: observacion.carga.color_hex }}
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                />
              ) : null}
              <span>
                {materia} · {grupoNombre}
              </span>
            </span>
            <time>{formatearFechaLegible(observacion.fecha)}</time>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span
            className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
              observacion.revisada_en_pc
                ? 'bg-sync-green-bg text-on-sync-green-bg'
                : 'bg-pending-amber-bg text-on-pending-amber-bg'
            }`}
          >
            <AulaIcon
              name={observacion.revisada_en_pc ? 'check_circle' : 'inbox'}
              className="w-4 h-4"
            />
            <span>
              {observacion.revisada_en_pc ? 'Formalizada' : 'Por revisar'}
            </span>
          </span>
        </div>
      </div>

      {/* Nota rápida capturada en aula */}
      <div className="rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wide">
            Nota rápida de aula
          </span>
          <button
            type="button"
            disabled={ocupado}
            onClick={copiarNotaRapidaAlDetalle}
            className="min-h-[44px] inline-flex items-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
          >
            <AulaIcon name="edit_note" className="w-4 h-4 shrink-0" />
            <span>Copiar nota rápida al detalle</span>
          </button>
        </div>
        <p className="whitespace-pre-wrap font-body text-body-lg text-light-on-surface text-pretty">
          {observacion.nota_rapida}
        </p>
      </div>

      {/* Categoría y detalle formal */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-gutter-md items-start">
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor={`categoria-${observacion.id}`}
            className="font-label text-label-lg text-light-on-surface"
          >
            Categoría
          </label>
          <select
            id={`categoria-${observacion.id}`}
            disabled={ocupado}
            value={categoria}
            onChange={(event) =>
              setCategoria(event.target.value as CategoriaObservacionUI)
            }
            className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface disabled:opacity-60"
          >
            {CATEGORIAS_OPCIONES.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <label
                htmlFor={`detalle-formal-${observacion.id}`}
                className="font-label text-label-lg text-light-on-surface"
              >
                Detalle formal (observador)
              </label>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {detalleFormal.trim().length}/2000
              </span>
            </div>

            <button
              type="button"
              disabled={!enLinea || ocupado || generandoIa}
              onClick={() => void solicitarSugerenciaIa()}
              className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              <AulaIcon name="sparkles" className="w-4 h-4 shrink-0" />
              <span>
                {generandoIa
                  ? 'Mejorando con IA...'
                  : 'Mejorar redacción con IA'}
              </span>
            </button>
          </div>

          <textarea
            id={`detalle-formal-${observacion.id}`}
            rows={4}
            maxLength={2000}
            disabled={ocupado}
            value={detalleFormal}
            onChange={(event) => {
              setDetalleFormal(event.target.value);
              if (!tocado) {
                setTocado(true);
              }
              setErrorMsg(null);
              setFeedbackOk(null);
              setErrorIa(null);
            }}
            placeholder="Redacta el registro pedagógico formal, acuerdos con el estudiante o seguimiento..."
            className="w-full min-h-[120px] rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 disabled:opacity-60"
          />

          {!enLinea ? (
            <p className="font-label text-label-sm text-on-pending-amber-bg">
              Sin conexión a internet. Conéctate para mejorar la redacción con IA.
            </p>
          ) : null}

          {avisoIa ? (
            <p
              role="status"
              className="rounded-md border border-brand-blue/25 bg-light-primary-container/50 px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-primary-container"
            >
              {avisoIa}
            </p>
          ) : null}

          {errorIa ? (
            <p
              role="alert"
              className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-xs font-label text-label-sm text-on-absent-red-bg"
            >
              {errorIa}
            </p>
          ) : null}

          {tocado && errorDetalle ? (
            <p
              role="alert"
              className="font-label text-label-sm text-on-absent-red-bg"
            >
              {errorDetalle}
            </p>
          ) : (
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Mínimo 10 caracteres para guardar el detalle formal.
            </span>
          )}
        </div>
      </div>

      {errorMsg ? (
        <p
          role="alert"
          className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm font-body text-body-md text-on-absent-red-bg"
        >
          {errorMsg}
        </p>
      ) : null}

      {feedbackOk ? (
        <p
          role="status"
          className="rounded-md border border-sync-green/30 bg-sync-green-bg px-gutter-md py-gutter-sm font-body text-body-md text-on-sync-green-bg"
        >
          {feedbackOk}
        </p>
      ) : null}

      {/* Acciones principales */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void guardarRevision(true)}
            className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
          >
            <AulaIcon name="check" className="w-5 h-5 shrink-0" />
            <span>
              {guardandoModo === 'revisar'
                ? 'Guardando...'
                : 'Guardar y marcar revisada'}
            </span>
          </button>

          <button
            type="button"
            disabled={ocupado}
            onClick={() => void guardarRevision(false)}
            className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
          >
            <span>
              {guardandoModo === 'borrador'
                ? 'Guardando borrador...'
                : 'Guardar borrador'}
            </span>
          </button>
        </div>

        {!anulando ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              setAnulando(true);
              setMotivoAnulacion('');
              setTocadoAnulacion(false);
              setErrorAnulacion(null);
            }}
            className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-on-absent-red-bg transition-colors duration-state-change hover:bg-absent-red-bg disabled:opacity-60"
          >
            <AulaIcon name="trash" className="w-4 h-4 shrink-0" />
            <span>Anular</span>
          </button>
        ) : null}
      </div>

      {/* Confirmación de anulación lógica */}
      {anulando ? (
        <form
          onSubmit={confirmarAnulacion}
          noValidate
          className="rounded-lg border border-absent-red/30 bg-absent-red-bg p-gutter-md flex flex-col gap-gutter-sm"
        >
          <label
            htmlFor={`motivo-anular-${observacion.id}`}
            className="font-label text-label-lg text-on-absent-red-bg"
          >
            Motivo de anulación
          </label>
          <input
            id={`motivo-anular-${observacion.id}`}
            type="text"
            maxLength={300}
            disabled={procesandoAnulacion}
            value={motivoAnulacion}
            onChange={(event) => {
              setMotivoAnulacion(event.target.value);
              if (!tocadoAnulacion) {
                setTocadoAnulacion(true);
              }
            }}
            placeholder="Ej: Observación duplicada o asignada a otro estudiante"
            className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface"
          />

          {tocadoAnulacion && errorMotivoAnulacion ? (
            <p
              role="alert"
              className="font-label text-label-sm text-on-absent-red-bg"
            >
              {errorMotivoAnulacion}
            </p>
          ) : null}

          {errorAnulacion ? (
            <p
              role="alert"
              className="font-label text-label-sm text-on-absent-red-bg"
            >
              {errorAnulacion}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-gutter-sm">
            <button
              type="submit"
              disabled={procesandoAnulacion}
              className="min-h-12 rounded-md bg-absent-red px-gutter-lg font-label text-label-lg text-light-on-error transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
            >
              {procesandoAnulacion ? 'Anulando...' : 'Confirmar anulación'}
            </button>
            <button
              type="button"
              disabled={procesandoAnulacion}
              onClick={() => {
                setAnulando(false);
                setMotivoAnulacion('');
                setTocadoAnulacion(false);
                setErrorAnulacion(null);
              }}
              className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

type BandejaRevisionPcViewProps = {
  initialObservaciones: ObservacionBandejaItem[];
  materiasActivas: MateriaBandejaItem[];
  selectedId?: string;
  acciones: BandejaPcAcciones;
};

function determinarTabInicial(
  observaciones: ReadonlyArray<ObservacionBandejaItem>,
  selectedId?: string,
): TabBandeja {
  if (selectedId) {
    const objetivo = observaciones.find(
      (obs) => obs.id === selectedId && !obs.anulada,
    );
    if (objetivo?.revisada_en_pc) {
      return 'formalizadas';
    }
  }
  return 'pendientes';
}

export function BandejaRevisionPcView({
  initialObservaciones,
  materiasActivas,
  selectedId,
  acciones,
}: BandejaRevisionPcViewProps) {
  const [observaciones, setObservaciones] =
    useState<ObservacionBandejaItem[]>(initialObservaciones);
  const [prevSelectedId, setPrevSelectedId] = useState(selectedId);
  const [tab, setTab] = useState<TabBandeja>(() =>
    determinarTabInicial(initialObservaciones, selectedId),
  );
  const [filtroMateriaId, setFiltroMateriaId] = useState<string>('TODAS');
  const [filtroCategoria, setFiltroCategoria] = useState<
    CategoriaObservacionUI | 'TODAS'
  >('TODAS');
  const [busqueda, setBusqueda] = useState('');
  const [bannerMensaje, setBannerMensaje] = useState<string | null>(null);

  if (selectedId !== prevSelectedId) {
    setPrevSelectedId(selectedId);
    setTab(determinarTabInicial(observaciones, selectedId));
  }

  const activas = useMemo(
    () => observaciones.filter((obs) => !obs.anulada),
    [observaciones],
  );

  const totalPorRevisar = useMemo(
    () => activas.filter((obs) => !obs.revisada_en_pc).length,
    [activas],
  );
  const totalFormalizadas = activas.length - totalPorRevisar;

  const observacionesFiltradas = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return activas.filter((obs) => {
      const correspondeTab =
        tab === 'pendientes' ? !obs.revisada_en_pc : obs.revisada_en_pc;
      if (!correspondeTab) {
        return false;
      }

      if (
        filtroMateriaId !== 'TODAS' &&
        obs.asignacion_id !== filtroMateriaId
      ) {
        return false;
      }

      if (
        filtroCategoria !== 'TODAS' &&
        obs.categoria !== filtroCategoria
      ) {
        return false;
      }

      if (termino.length > 0) {
        const nombre = normalizarTexto(obs.estudiante?.nombre_completo ?? '');
        const numero = obs.estudiante
          ? String(obs.estudiante.numero_lista).padStart(2, '0')
          : '';
        const materia = normalizarTexto(obs.carga?.materia ?? '');
        const grupo = normalizarTexto(obs.carga?.grupo?.nombre ?? '');
        const nota = normalizarTexto(obs.nota_rapida);
        const detalle = normalizarTexto(obs.detalle_formal ?? '');

        if (
          !nombre.includes(termino) &&
          !numero.includes(termino) &&
          !materia.includes(termino) &&
          !grupo.includes(termino) &&
          !nota.includes(termino) &&
          !detalle.includes(termino)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [activas, tab, filtroMateriaId, filtroCategoria, busqueda]);

  function handleObservacionActualizada(
    actualizada: {
      id: string;
      detalle_formal: string | null;
      revisada_en_pc: boolean;
      categoria: CategoriaObservacionUI;
    },
    mensaje: string,
  ) {
    setObservaciones((prev) =>
      prev.map((obs) =>
        obs.id === actualizada.id
          ? {
              ...obs,
              detalle_formal: actualizada.detalle_formal,
              revisada_en_pc: actualizada.revisada_en_pc,
              categoria: actualizada.categoria,
            }
          : obs,
      ),
    );
    setBannerMensaje(mensaje);
  }

  function handleObservacionAnulada(id: string) {
    setObservaciones((prev) => prev.filter((obs) => obs.id !== id));
    setBannerMensaje('Observación anulada correctamente.');
  }

  return (
    <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 md:pb-section flex flex-col gap-gutter-xl max-w-[480px] md:max-w-5xl mx-auto w-full">
      {/* Cabecera */}
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex items-center gap-gutter-sm">
            <Link
              href="/"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface"
              aria-label="Volver a Inicio"
            >
              <AulaIcon name="arrow_back" className="w-5 h-5" />
            </Link>
            <h1 className="font-headline text-display-md-mobile md:text-display-md text-light-on-surface">
              Bandeja de revisión PC
            </h1>
          </div>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Formaliza en computador las notas rápidas capturadas en clase.
          </p>
        </div>

        <SyncStatusBadge />
      </header>

      {/* Pestañas Por revisar / Formalizadas */}
      <section
        aria-label="Estado de revisión"
        className="flex flex-wrap items-center gap-gutter-sm"
      >
        <button
          type="button"
          onClick={() => setTab('pendientes')}
          className={`min-h-12 inline-flex items-center gap-gutter-xs rounded-full px-gutter-lg font-label text-label-lg transition-colors duration-state-change ${
            tab === 'pendientes'
              ? 'bg-light-primary text-light-on-primary'
              : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          <AulaIcon name="inbox" className="w-5 h-5 shrink-0" />
          <span className="tabular-nums">Por revisar ({totalPorRevisar})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('formalizadas')}
          className={`min-h-12 inline-flex items-center gap-gutter-xs rounded-full px-gutter-lg font-label text-label-lg transition-colors duration-state-change ${
            tab === 'formalizadas'
              ? 'bg-light-primary text-light-on-primary'
              : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
          <span className="tabular-nums">
            Formalizadas ({totalFormalizadas})
          </span>
        </button>
      </section>

      {/* Filtros: Buscador, Materia y Categoría */}
      <section
        aria-label="Filtros de bandeja"
        className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
      >
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="bandeja-busqueda"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Buscar estudiante o texto
          </label>
          <div className="relative">
            <AulaIcon
              name="search"
              className="w-5 h-5 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              id="bandeja-busqueda"
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Nombre, #lista o nota..."
              className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface pl-10 pr-gutter-md font-body text-body-md text-light-on-surface"
            />
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="bandeja-materia"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Materia y grupo
          </label>
          <select
            id="bandeja-materia"
            value={filtroMateriaId}
            onChange={(event) => setFiltroMateriaId(event.target.value)}
            className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
          >
            <option value="TODAS">Todas las materias</option>
            {materiasActivas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.materia} · {m.grupoNombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="bandeja-categoria"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Categoría
          </label>
          <select
            id="bandeja-categoria"
            value={filtroCategoria}
            onChange={(event) =>
              setFiltroCategoria(
                event.target.value as CategoriaObservacionUI | 'TODAS',
              )
            }
            className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface"
          >
            <option value="TODAS">Todas las categorías</option>
            {CATEGORIAS_OPCIONES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {bannerMensaje ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-sync-green/30 bg-sync-green-bg px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md text-on-sync-green-bg"
        >
          <span className="font-label text-label-lg">{bannerMensaje}</span>
          <button
            type="button"
            onClick={() => setBannerMensaje(null)}
            aria-label="Ocultar aviso"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-low/60"
          >
            <AulaIcon name="close" className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Listado de tarjetas */}
      {observacionesFiltradas.length === 0 ? (
        <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-on-sync-green-bg bg-sync-green-bg px-gutter-md py-gutter-xs rounded-full">
            <AulaIcon name="check_circle" className="w-5 h-5" />
            <span className="font-label text-label-lg">
              {tab === 'pendientes' ? 'Bandeja al día' : 'Sin resultados'}
            </span>
          </div>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            {activas.length === 0
              ? 'No tienes observaciones registradas todavía'
              : tab === 'pendientes' && totalPorRevisar === 0
                ? 'Todas tus observaciones han sido revisadas'
                : 'No hay observaciones que coincidan con estos filtros'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {tab === 'pendientes' && totalPorRevisar === 0
              ? 'Puedes revisar las observaciones formalizadas en la pestaña Formalizadas o volver a tus grupos.'
              : 'Prueba limpiando la búsqueda o seleccionando otra materia o categoría.'}
          </p>
          <div className="flex flex-wrap gap-gutter-sm">
            {busqueda || filtroMateriaId !== 'TODAS' || filtroCategoria !== 'TODAS' ? (
              <button
                type="button"
                onClick={() => {
                  setBusqueda('');
                  setFiltroMateriaId('TODAS');
                  setFiltroCategoria('TODAS');
                }}
                className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-primary hover:bg-light-surface-container"
              >
                Limpiar filtros
              </button>
            ) : null}
            <Link
              href="/"
              className="min-h-12 inline-flex items-center justify-center rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary hover:opacity-95"
            >
              Volver a Inicio
            </Link>
          </div>
        </section>
      ) : (
        <section
          aria-label="Listado de observaciones para revisión"
          className="flex flex-col gap-gutter-lg"
        >
          {observacionesFiltradas.map((obs) => (
            <TarjetaRevisionPc
              key={obs.id}
              observacion={obs}
              resaltada={selectedId === obs.id}
              acciones={acciones}
              onActualizada={handleObservacionActualizada}
              onAnulada={handleObservacionAnulada}
            />
          ))}
        </section>
      )}
    </main>
  );
}
