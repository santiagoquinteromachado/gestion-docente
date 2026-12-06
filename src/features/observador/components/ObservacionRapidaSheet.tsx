'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import type {
  AccionSalonResultado,
  CategoriaObservacionUI,
  EstudianteSalonItem,
  ObservacionSalonItem,
} from '@/features/asistencia/components/types';
import { ObservacionSchema } from '../schemas/observacion.schema';

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

type CategoriaConfig = {
  value: CategoriaObservacionUI;
  label: string;
};

const CATEGORIAS_OBSERVACION: ReadonlyArray<CategoriaConfig> = [
  { value: 'TAREA', label: 'Tarea' },
  { value: 'CONVIVENCIA', label: 'Convivencia' },
  { value: 'PARTICIPACION', label: 'Participación' },
  { value: 'ACADEMICO', label: 'Académico' },
  { value: 'OTRO', label: 'Otro' },
];

function obtenerConstructorVoz(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const win = window as unknown as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function traducirErrorVoz(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permite el acceso al micrófono en tu navegador para dictar por voz.';
    case 'no-speech':
      return 'No se detectó voz. Intenta hablar más cerca del micrófono.';
    case 'audio-capture':
      return 'No se encontró un micrófono disponible en este dispositivo.';
    case 'network':
      return 'El dictado por voz requiere conexión de red en este navegador. Puedes escribir la nota.';
    default:
      return 'No fue posible completar el dictado por voz. Puedes escribir la observación.';
  }
}

type ObservacionRapidaSheetProps = {
  abierto: boolean;
  asignacionId: string;
  fecha: string;
  estudiante: EstudianteSalonItem | null;
  onCerrar: () => void;
  onGuardar: (input: {
    asignacion_id: string;
    estudiante_id: string;
    fecha: string;
    categoria: CategoriaObservacionUI;
    nota_rapida: string;
  }) => Promise<AccionSalonResultado<ObservacionSalonItem>>;
  onObservacionCreada: (
    observacion: ObservacionSalonItem,
    modoOffline?: boolean,
  ) => void;
};

const suscripcionVacia = () => () => {};

function getSoportaVozCliente(): boolean {
  return obtenerConstructorVoz() !== null;
}

function getSoportaVozServidor(): boolean {
  return false;
}

export function ObservacionRapidaSheet({
  abierto,
  asignacionId,
  fecha,
  estudiante,
  onCerrar,
  onGuardar,
  onObservacionCreada,
}: ObservacionRapidaSheetProps) {
  const sessionKey = `${abierto ? 'open' : 'closed'}-${estudiante?.estudiante_id ?? 'none'}`;
  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);
  const [categoria, setCategoria] = useState<CategoriaObservacionUI>('CONVIVENCIA');
  const [notaRapida, setNotaRapida] = useState('');
  const [tocado, setTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [escuchando, setEscuchando] = useState<boolean>(false);
  const [mensajeVoz, setMensajeVoz] = useState<string | null>(null);

  const soportaVoz = useSyncExternalStore(
    suscripcionVacia,
    getSoportaVozCliente,
    getSoportaVozServidor,
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setCategoria('CONVIVENCIA');
    setNotaRapida('');
    setTocado(false);
    setErrorServidor(null);
    setMensajeVoz(null);
    setEscuchando(false);
  }

  const cerrarConLimpieza = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setEscuchando(false);
    onCerrar();
  }, [onCerrar]);

  useEffect(() => {
    if (!abierto) {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !guardando) {
        cerrarConLimpieza();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto, guardando, cerrarConLimpieza]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  if (!abierto || !estudiante) {
    return null;
  }

  const validacion = ObservacionSchema.safeParse({
    asignacion_id: asignacionId,
    estudiante_id: estudiante.estudiante_id,
    fecha,
    categoria,
    nota_rapida: notaRapida,
  });

  const errorValidacion = !validacion.success
    ? validacion.error.issues[0]?.message ?? 'Revisa el texto de la observación.'
    : null;

  function alternarDictadoVoz() {
    if (escuchando) {
      recognitionRef.current?.stop();
      setEscuchando(false);
      return;
    }

    const RecognitionCtor = obtenerConstructorVoz();
    if (!RecognitionCtor) {
      setMensajeVoz(
        'Tu navegador no soporta dictado por voz. Puedes escribir la observación directamente.',
      );
      return;
    }

    setMensajeVoz(null);

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'es-CO';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript?.trim();
          if (transcript) {
            chunks.push(transcript);
          }
        }

        const textoReconocido = chunks.join(' ').trim();
        if (textoReconocido.length > 0) {
          setNotaRapida((prev) => {
            const limpio = prev.trim();
            return limpio.length > 0
              ? `${limpio} ${textoReconocido}`
              : textoReconocido;
          });
          setTocado(true);
        }
      };

      recognition.onerror = (event) => {
        setMensajeVoz(traducirErrorVoz(event.error));
        setEscuchando(false);
      };

      recognition.onend = () => {
        setEscuchando(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setEscuchando(true);
      recognition.start();
    } catch {
      setEscuchando(false);
      setMensajeVoz(
        'No fue posible iniciar el dictado por voz. Puedes escribir la observación.',
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTocado(true);
    setErrorServidor(null);

    if (!validacion.success) {
      return;
    }

    if (escuchando) {
      recognitionRef.current?.stop();
      setEscuchando(false);
    }

    setGuardando(true);
    try {
      const resultado = await onGuardar({
        asignacion_id: validacion.data.asignacion_id,
        estudiante_id: validacion.data.estudiante_id,
        fecha: validacion.data.fecha,
        categoria: validacion.data.categoria,
        nota_rapida: validacion.data.nota_rapida,
      });

      if (!resultado.ok) {
        setErrorServidor(resultado.error);
        return;
      }

      onObservacionCreada(resultado.data, resultado.modoOffline);
      cerrarConLimpieza();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !guardando) {
          cerrarConLimpieza();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-observacion-rapida"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Observación rápida
            </p>
            <h2
              id="titulo-observacion-rapida"
              className="mt-0.5 text-xl font-bold text-slate-900"
            >
              #{estudiante.numero_lista} · {estudiante.nombre_completo}
            </h2>
          </div>

          <button
            type="button"
            disabled={guardando}
            onClick={cerrarConLimpieza}
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5" noValidate>
          <div className="space-y-2">
            <span className="block text-base font-semibold text-slate-900">
              Categoría
            </span>
            <div
              role="group"
              aria-label="Categoría de observación"
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {CATEGORIAS_OBSERVACION.map((opcion) => {
                const activa = categoria === opcion.value;
                return (
                  <button
                    key={opcion.value}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setCategoria(opcion.value)}
                    className={`min-h-12 rounded-xl border px-3 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
                      activa
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {opcion.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="nota-rapida-input"
                className="text-base font-semibold text-slate-900"
              >
                Observación del aula
              </label>

              <button
                type="button"
                disabled={guardando}
                onClick={alternarDictadoVoz}
                className={`inline-flex min-h-12 items-center gap-2 rounded-xl border px-3.5 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60 ${
                  escuchando
                    ? 'border-[#EF4444] bg-[#EF4444] text-white'
                    : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{escuchando ? 'Detener dictado' : 'Dictar por voz'}</span>
              </button>
            </div>

            {escuchando ? (
              <div
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full bg-[#FEF3C7] px-3.5 py-1.5 text-sm font-semibold text-[#92400E]"
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#F59E0B]"
                />
                <span>Escuchando... habla claro en español</span>
              </div>
            ) : null}

            {!soportaVoz ? (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                Tu navegador no soporta dictado por voz. Puedes escribir la observación directamente.
              </p>
            ) : null}

            {mensajeVoz ? (
              <p
                role="status"
                className="rounded-xl border border-amber-200 bg-[#FEF3C7] px-3.5 py-2.5 text-sm font-medium text-[#92400E]"
              >
                {mensajeVoz}
              </p>
            ) : null}

            <textarea
              id="nota-rapida-input"
              rows={4}
              maxLength={1000}
              value={notaRapida}
              onChange={(event) => {
                setNotaRapida(event.target.value);
                if (!tocado) {
                  setTocado(true);
                }
              }}
              placeholder="Ej: Participó activamente en el taller de lectura y ayudó a sus compañeros."
              className="min-h-28 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              {tocado && errorValidacion ? (
                <p role="alert" className="font-semibold text-[#EF4444]">
                  {errorValidacion}
                </p>
              ) : (
                <span className="text-slate-600">
                  Mínimo 5 caracteres para guardar.
                </span>
              )}
              <span className="font-medium text-slate-500">
                {notaRapida.trim().length}/1000
              </span>
            </div>
          </div>

          {errorServidor ? (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-base font-medium text-red-800"
            >
              {errorServidor}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={guardando}
            className="min-h-12 w-full rounded-xl bg-[#3B82F6] px-4 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60"
          >
            {guardando ? 'Guardando observación...' : 'Guardar observación'}
          </button>
        </form>
      </div>
    </div>
  );
}
