'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { SyncStatusBadge } from '@/shared/ui/SyncStatusBadge';
import { esRecursoStorageGuia } from '../schemas/planeacion.schema';
import { FormularioPlaneacionModal } from './FormularioPlaneacionModal';
import { TarjetaPlaneacion } from './TarjetaPlaneacion';
import type {
  ActualizarPlaneacionPayload,
  CrearPlaneacionPayload,
  MateriaPlaneacionItem,
  PlaneacionAcciones,
  PlaneacionCargaInfo,
  PlaneacionGuardadaData,
  PlaneacionItem,
} from './types';

type EstadoFiltro = 'TODAS' | 'PENDIENTES' | 'EJECUTADAS';

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function construirCargaDesdeMateria(
  materia: MateriaPlaneacionItem | undefined,
): PlaneacionCargaInfo | null {
  if (!materia) {
    return null;
  }

  return {
    id: materia.id,
    materia: materia.materia,
    color_hex: materia.color_hex,
    activa: true,
    grupo: {
      id: materia.grupoId,
      nombre: materia.grupoNombre,
      anio_lectivo: materia.anioLectivo,
    },
  };
}

function ordenarPlaneaciones(
  lista: ReadonlyArray<PlaneacionItem>,
): PlaneacionItem[] {
  return [...lista].sort((a, b) => {
    const cmpFecha = b.fecha_clase.localeCompare(a.fecha_clase);
    if (cmpFecha !== 0) return cmpFecha;
    return b.created_at.localeCompare(a.created_at);
  });
}

type PlaneacionViewProps = {
  initialPlaneaciones: PlaneacionItem[];
  materiasActivas: MateriaPlaneacionItem[];
  fechaHoy: string;
  acciones: PlaneacionAcciones;
};

export function PlaneacionView({
  initialPlaneaciones,
  materiasActivas,
  fechaHoy,
  acciones,
}: PlaneacionViewProps) {
  const [prevInitialPlaneaciones, setPrevInitialPlaneaciones] =
    useState(initialPlaneaciones);
  const [planeaciones, setPlaneaciones] =
    useState<PlaneacionItem[]>(initialPlaneaciones);

  if (initialPlaneaciones !== prevInitialPlaneaciones) {
    setPrevInitialPlaneaciones(initialPlaneaciones);
    setPlaneaciones(initialPlaneaciones);
  }

  const [filtroMateriaId, setFiltroMateriaId] = useState<string>('TODAS');
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoFiltro>('TODAS');
  const [busqueda, setBusqueda] = useState('');

  const [modalAbierto, setModalAbierto] = useState(false);
  const [planeacionEditar, setPlaneacionEditar] =
    useState<PlaneacionItem | null>(null);
  const [feedback, setFeedback] = useState<{
    tipo: 'exito' | 'offline' | 'error';
    texto: string;
  } | null>(null);

  const materiasPorId = useMemo(
    () => new Map(materiasActivas.map((m) => [m.id, m])),
    [materiasActivas],
  );

  const { filtradas, conteos } = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    const base = planeaciones.filter((item) => {
      if (
        filtroMateriaId !== 'TODAS' &&
        item.asignacion_id !== filtroMateriaId
      ) {
        return false;
      }

      if (termino.length > 0) {
        const tema = normalizarTexto(item.tema);
        const objetivo = normalizarTexto(item.objetivo_pedagogico ?? '');
        const materia = normalizarTexto(item.carga?.materia ?? '');
        const grupo = normalizarTexto(item.carga?.grupo?.nombre ?? '');

        if (
          !tema.includes(termino) &&
          !objetivo.includes(termino) &&
          !materia.includes(termino) &&
          !grupo.includes(termino)
        ) {
          return false;
        }
      }

      return true;
    });

    let pendientes = 0;
    let ejecutadas = 0;
    for (const item of base) {
      if (item.ejecutada) {
        ejecutadas += 1;
      } else {
        pendientes += 1;
      }
    }

    const porEstado =
      estadoFiltro === 'PENDIENTES'
        ? base.filter((item) => !item.ejecutada)
        : estadoFiltro === 'EJECUTADAS'
          ? base.filter((item) => item.ejecutada)
          : base;

    return {
      filtradas: porEstado,
      conteos: {
        total: base.length,
        pendientes,
        ejecutadas,
      },
    };
  }, [planeaciones, filtroMateriaId, estadoFiltro, busqueda]);

  function abrirCrearModal() {
    setPlaneacionEditar(null);
    setModalAbierto(true);
    setFeedback(null);
  }

  function abrirEditarModal(planeacion: PlaneacionItem) {
    setPlaneacionEditar(planeacion);
    setModalAbierto(true);
    setFeedback(null);
  }

  function mapearGuardadaAItem(
    guardada: PlaneacionGuardadaData,
    cargaAnterior?: PlaneacionCargaInfo | null,
  ): PlaneacionItem {
    const materia = materiasPorId.get(guardada.asignacion_id);
    return {
      ...guardada,
      carga: construirCargaDesdeMateria(materia) ?? cargaAnterior ?? null,
    };
  }

  async function handleCrear(
    input: CrearPlaneacionPayload,
  ): Promise<string | null> {
    const resultado = await acciones.crearPlaneacion(input);
    if (!resultado.ok) {
      return resultado.error;
    }

    const nuevoItem = mapearGuardadaAItem(resultado.data);
    setPlaneaciones((prev) => ordenarPlaneaciones([nuevoItem, ...prev]));
    setFeedback({
      tipo: 'exito',
      texto: resultado.message ?? 'Planeación creada correctamente.',
    });
    return null;
  }

  async function handleActualizar(
    input: ActualizarPlaneacionPayload,
  ): Promise<string | null> {
    const resultado = await acciones.actualizarPlaneacion(input);
    if (!resultado.ok) {
      return resultado.error;
    }

    setPlaneaciones((prev) =>
      ordenarPlaneaciones(
        prev.map((item) =>
          item.id === resultado.data.id
            ? mapearGuardadaAItem(resultado.data, item.carga)
            : item,
        ),
      ),
    );
    setFeedback({
      tipo: 'exito',
      texto: resultado.message ?? 'Planeación actualizada correctamente.',
    });
    return null;
  }

  async function handleAlternarEjecucion(planeacion: PlaneacionItem) {
    const siguienteEstado = !planeacion.ejecutada;
    const resultado = await acciones.cambiarEjecucionPlaneacion({
      id: planeacion.id,
      ejecutada: siguienteEstado,
    });

    if (!resultado.ok) {
      setFeedback({
        tipo: 'error',
        texto: resultado.error,
      });
      return;
    }

    setPlaneaciones((prev) =>
      prev.map((item) =>
        item.id === resultado.data.id
          ? { ...item, ejecutada: resultado.data.ejecutada }
          : item,
      ),
    );

    if (resultado.modoOffline) {
      setFeedback({
        tipo: 'offline',
        texto:
          'Cambio guardado en el dispositivo. Se sincronizará automáticamente al recuperar conexión.',
      });
    } else {
      setFeedback({
        tipo: 'exito',
        texto:
          resultado.message ??
          (resultado.data.ejecutada
            ? 'Planeación marcada como ejecutada.'
            : 'Planeación marcada como pendiente.'),
      });
    }
  }

  async function handleEliminar(id: string): Promise<boolean> {
    const resultado = await acciones.eliminarPlaneacion({ id });
    if (!resultado.ok) {
      setFeedback({
        tipo: 'error',
        texto: resultado.error,
      });
      return false;
    }

    setPlaneaciones((prev) => prev.filter((item) => item.id !== id));
    setFeedback({
      tipo: 'exito',
      texto: resultado.message ?? 'Planeación eliminada correctamente.',
    });
    return true;
  }

  async function handleSubirGuia(
    planeacionId: string,
    archivo: File,
  ): Promise<boolean> {
    const resultado = await acciones.subirGuiaPlaneacion({
      planeacionId,
      archivo,
    });

    if (!resultado.ok) {
      setFeedback({
        tipo: 'error',
        texto: resultado.error,
      });
      return false;
    }

    const { recurso } = resultado.data;
    setPlaneaciones((prev) =>
      prev.map((item) =>
        item.id === resultado.data.planeacionId
          ? {
              ...item,
              recursos_urls: [...item.recursos_urls, recurso],
            }
          : item,
      ),
    );
    setFeedback({
      tipo: 'exito',
      texto: resultado.message ?? `Guía "${recurso.nombre}" subida correctamente.`,
    });
    return true;
  }

  async function handleAbrirGuia(planeacionId: string, path: string) {
    const resultado = await acciones.obtenerUrlFirmadaGuia({
      planeacionId,
      path,
    });

    if (!resultado.ok) {
      setFeedback({
        tipo: 'error',
        texto: resultado.error,
      });
      return;
    }

    if (typeof window !== 'undefined') {
      const ventana = window.open(
        resultado.data.signedUrl,
        '_blank',
        'noopener,noreferrer',
      );
      if (!ventana) {
        setFeedback({
          tipo: 'error',
          texto:
            'El navegador bloqueó la pestaña emergente. Permite abrir ventanas para ver la guía.',
        });
      }
    }
  }

  async function handleEliminarGuia(
    planeacionId: string,
    path: string,
  ): Promise<boolean> {
    const resultado = await acciones.eliminarGuiaPlaneacion({
      planeacionId,
      path,
    });

    if (!resultado.ok) {
      setFeedback({
        tipo: 'error',
        texto: resultado.error,
      });
      return false;
    }

    setPlaneaciones((prev) =>
      prev.map((item) =>
        item.id === resultado.data.planeacionId
          ? {
              ...item,
              recursos_urls: item.recursos_urls.filter(
                (rec) =>
                  !(
                    esRecursoStorageGuia(rec) &&
                    rec.path === resultado.data.pathEliminado
                  ),
              ),
            }
          : item,
      ),
    );
    setFeedback({
      tipo: 'exito',
      texto: resultado.message ?? 'Guía eliminada correctamente.',
    });
    return true;
  }

  return (
    <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 md:pb-section flex flex-col gap-gutter-xl max-w-[480px] md:max-w-5xl mx-auto w-full">
      {/* Cabecera */}
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <h1 className="font-headline text-display-md-mobile md:text-display-md text-light-on-surface">
            Planeación de clases
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Organiza temas, objetivos, enlaces y guías privadas para cada grupo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <SyncStatusBadge />
          <button
            type="button"
            disabled={materiasActivas.length === 0}
            onClick={abrirCrearModal}
            className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
          >
            <AulaIcon name="add" className="w-5 h-5 shrink-0" />
            <span>Nueva planeación</span>
          </button>
        </div>
      </header>

      {/* Chips horizontales por materia activa */}
      {materiasActivas.length > 0 ? (
        <section
          aria-label="Filtrar por materia"
          className="flex items-center gap-gutter-sm overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setFiltroMateriaId('TODAS')}
            className={`min-h-[44px] inline-flex items-center rounded-full px-gutter-md font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
              filtroMateriaId === 'TODAS'
                ? 'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Todas
          </button>
          {materiasActivas.map((materia) => {
            const activa = filtroMateriaId === materia.id;
            return (
              <button
                key={materia.id}
                type="button"
                onClick={() => setFiltroMateriaId(materia.id)}
                className={`min-h-[44px] inline-flex items-center gap-gutter-xs rounded-full px-gutter-md font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                  activa
                    ? 'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                    : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: materia.color_hex }}
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                />
                <span>
                  {materia.materia} · {materia.grupoNombre}
                </span>
              </button>
            );
          })}
        </section>
      ) : null}

      {/* Tabs de estado + buscador instantáneo */}
      <section
        aria-label="Filtros de estado y búsqueda"
        className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {(
            [
              {
                key: 'TODAS' as const,
                label: `Todas (${conteos.total})`,
              },
              {
                key: 'PENDIENTES' as const,
                label: `Pendientes (${conteos.pendientes})`,
              },
              {
                key: 'EJECUTADAS' as const,
                label: `Ejecutadas (${conteos.ejecutadas})`,
              },
            ] satisfies ReadonlyArray<{ key: EstadoFiltro; label: string }>
          ).map((tab) => {
            const activo = estadoFiltro === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setEstadoFiltro(tab.key)}
                className={`min-h-[44px] rounded-full px-gutter-md font-label text-label-lg tabular-nums transition-colors duration-state-change ${
                  activo
                    ? 'bg-light-primary text-light-on-primary'
                    : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <AulaIcon
            name="search"
            className="w-5 h-5 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            aria-label="Buscar planeaciones"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar tema, objetivo o grupo..."
            className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low pl-10 pr-gutter-md font-body text-body-md text-light-on-surface"
          />
        </div>
      </section>

      {feedback ? (
        <div
          role={feedback.tipo === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-lg border px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md ${
            feedback.tipo === 'error'
              ? 'border-absent-red/30 bg-absent-red-bg text-on-absent-red-bg'
              : feedback.tipo === 'offline'
                ? 'border-pending-amber/30 bg-pending-amber-bg text-on-pending-amber-bg'
                : 'border-sync-green/30 bg-sync-green-bg text-on-sync-green-bg'
          }`}
        >
          <span className="font-label text-label-lg">{feedback.texto}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar aviso"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-low/60"
          >
            <AulaIcon name="close" className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Lista o estado vacío */}
      {materiasActivas.length === 0 ? (
        <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-md">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Primero crea una materia activa
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Para planear tus clases necesitas tener al menos una materia asignada a un grupo en Gestión.
          </p>
          <Link
            href="/gestion?tab=materias"
            className="min-h-12 inline-flex items-center justify-center rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary hover:opacity-95"
          >
            Ir a Gestión
          </Link>
        </section>
      ) : filtradas.length === 0 ? (
        <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-md">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            {planeaciones.length === 0
              ? 'Aún no tienes planeaciones registradas'
              : 'No hay planeaciones con estos filtros'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {planeaciones.length === 0
              ? 'Crea tu primera planeación con tema, objetivo y recursos de apoyo para tus clases.'
              : 'Prueba limpiando la búsqueda o cambiando el filtro de materia o estado.'}
          </p>
          <div className="flex flex-wrap gap-gutter-sm">
            {busqueda ||
            filtroMateriaId !== 'TODAS' ||
            estadoFiltro !== 'TODAS' ? (
              <button
                type="button"
                onClick={() => {
                  setBusqueda('');
                  setFiltroMateriaId('TODAS');
                  setEstadoFiltro('TODAS');
                }}
                className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-primary hover:bg-light-surface-container"
              >
                Limpiar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={abrirCrearModal}
                className="min-h-12 inline-flex items-center gap-gutter-xs rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary hover:opacity-95"
              >
                <AulaIcon name="add" className="w-5 h-5" />
                <span>Nueva planeación</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section
          aria-label="Lista de planeaciones"
          className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch"
        >
          {filtradas.map((item) => (
            <TarjetaPlaneacion
              key={item.id}
              planeacion={item}
              onAlternarEjecucion={handleAlternarEjecucion}
              onEditar={abrirEditarModal}
              onEliminar={handleEliminar}
              onSubirGuia={handleSubirGuia}
              onAbrirGuia={handleAbrirGuia}
              onEliminarGuia={handleEliminarGuia}
            />
          ))}
        </section>
      )}

      <FormularioPlaneacionModal
        abierto={modalAbierto}
        planeacionEditar={planeacionEditar}
        materiasActivas={materiasActivas}
        fechaHoy={fechaHoy}
        onCerrar={() => setModalAbierto(false)}
        onCrear={handleCrear}
        onActualizar={handleActualizar}
        onGenerarJustificacionIa={acciones.generarJustificacionIa}
      />
    </main>
  );
}
