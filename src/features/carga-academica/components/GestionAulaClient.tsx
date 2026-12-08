'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GestorGruposPanel } from './GestorGruposPanel';
import { GestorMateriasPanel } from './GestorMateriasPanel';
import { PegadoInteligenteEstudiantes } from './PegadoInteligenteEstudiantes';
import type {
  CargaConGrupoItem,
  DashboardAcciones,
  GrupoItem,
  ResumenDashboardData,
} from './types';

export type TabGestion = 'grupos' | 'estudiantes' | 'materias';

type GestionAulaClientProps = {
  initialResumen: ResumenDashboardData;
  initialTab?: TabGestion;
  acciones: DashboardAcciones;
};

export function GestionAulaClient({
  initialResumen,
  initialTab,
  acciones,
}: GestionAulaClientProps) {
  const router = useRouter();
  const [grupos, setGrupos] = useState<GrupoItem[]>(initialResumen.grupos);
  const [cargas, setCargas] = useState<CargaConGrupoItem[]>(
    initialResumen.cargas,
  );
  const [conteoEstudiantesPorGrupo, setConteoEstudiantesPorGrupo] = useState<
    Record<string, number>
  >(initialResumen.conteoEstudiantesPorGrupo);

  const [tabActiva, setTabActiva] = useState<TabGestion>(() => {
    if (initialTab) return initialTab;
    if (initialResumen.grupos.length === 0) return 'grupos';
    const totalEstudiantes = Object.values(
      initialResumen.conteoEstudiantesPorGrupo,
    ).reduce((acc, n) => acc + n, 0);
    if (totalEstudiantes === 0) return 'estudiantes';
    return 'materias';
  });

  const [prevInitialTab, setPrevInitialTab] = useState<TabGestion | undefined>(
    initialTab,
  );
  if (initialTab && initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setTabActiva(initialTab);
  }

  const totalEstudiantes = Object.values(conteoEstudiantesPorGrupo).reduce(
    (acc, n) => acc + n,
    0,
  );

  async function handleCrearGrupo(input: {
    nombre: string;
    anio_lectivo: number;
  }) {
    const res = await acciones.crearGrupo(input);
    if (res.ok) {
      setGrupos((prev) => [res.data, ...prev]);
      setConteoEstudiantesPorGrupo((prev) => ({
        ...prev,
        [res.data.id]: prev[res.data.id] ?? 0,
      }));
      router.refresh();
    }
    return res;
  }

  async function handleCrearCarga(input: {
    grupo_id: string;
    materia: string;
    color_hex: string;
  }) {
    const res = await acciones.crearCarga(input);
    if (res.ok) {
      const grupoRelacionado = grupos.find((g) => g.id === res.data.grupo_id);
      const nuevaCarga: CargaConGrupoItem = {
        ...res.data,
        grupo: grupoRelacionado
          ? {
              id: grupoRelacionado.id,
              nombre: grupoRelacionado.nombre,
              anio_lectivo: grupoRelacionado.anio_lectivo,
            }
          : null,
      };
      setCargas((prev) => [...prev, nuevaCarga]);
      router.refresh();
    }
    return res;
  }

  async function handleCambiarEstadoCarga(input: {
    id: string;
    activa: boolean;
  }) {
    const res = await acciones.cambiarEstadoCarga(input);
    if (res.ok) {
      setCargas((prev) =>
        prev.map((item) =>
          item.id === res.data.id ? { ...item, activa: res.data.activa } : item,
        ),
      );
      router.refresh();
    }
    return res;
  }

  async function handleImportarEstudiantes(input: {
    grupo_id: string;
    estudiantes: { numero_lista: number; nombre_completo: string }[];
  }) {
    const res = await acciones.importarEstudiantes(input);
    if (res.ok) {
      const listaActual = await acciones.obtenerEstudiantesGrupo(input.grupo_id);
      setConteoEstudiantesPorGrupo((prev) => ({
        ...prev,
        [input.grupo_id]: listaActual.ok
          ? listaActual.data.length
          : Math.max(prev[input.grupo_id] ?? 0, res.data.length),
      }));
      router.refresh();
    }
    return res;
  }

  return (
    <main className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 md:pb-section flex flex-col gap-gutter-xl max-w-[480px] md:max-w-5xl mx-auto w-full">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-md md:text-display-md text-light-on-surface">
          Gestión del aula
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Administra tus grupos, pega las listas desde Excel o Word y organiza tus materias activas o archivadas.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Secciones de gestión del aula"
        className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'grupos'}
          onClick={() => setTabActiva('grupos')}
          className={`min-h-12 rounded-md border px-gutter-lg font-label text-label-lg transition-colors duration-state-change ${
            tabActiva === 'grupos'
              ? 'border-light-primary bg-light-primary text-light-on-primary shadow-sm'
              : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          1. Grupos ({grupos.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'estudiantes'}
          onClick={() => setTabActiva('estudiantes')}
          className={`min-h-12 rounded-md border px-gutter-lg font-label text-label-lg transition-colors duration-state-change ${
            tabActiva === 'estudiantes'
              ? 'border-light-primary bg-light-primary text-light-on-primary shadow-sm'
              : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          2. Pegar estudiantes ({totalEstudiantes})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'materias'}
          onClick={() => setTabActiva('materias')}
          className={`min-h-12 rounded-md border px-gutter-lg font-label text-label-lg transition-colors duration-state-change ${
            tabActiva === 'materias'
              ? 'border-light-primary bg-light-primary text-light-on-primary shadow-sm'
              : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          3. Materias ({cargas.length})
        </button>
      </div>

      <div>
        {tabActiva === 'grupos' ? (
          <GestorGruposPanel
            grupos={grupos}
            conteoEstudiantesPorGrupo={conteoEstudiantesPorGrupo}
            onCrearGrupo={handleCrearGrupo}
          />
        ) : null}

        {tabActiva === 'estudiantes' ? (
          <PegadoInteligenteEstudiantes
            grupos={grupos}
            onImportarEstudiantes={handleImportarEstudiantes}
            onObtenerEstudiantesGrupo={acciones.obtenerEstudiantesGrupo}
          />
        ) : null}

        {tabActiva === 'materias' ? (
          <GestorMateriasPanel
            grupos={grupos}
            cargas={cargas}
            onCrearCarga={handleCrearCarga}
            onCambiarEstadoCarga={handleCambiarEstadoCarga}
          />
        ) : null}
      </div>
    </main>
  );
}
