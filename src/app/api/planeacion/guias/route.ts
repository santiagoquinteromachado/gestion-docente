import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { MAX_TAMANO_GUIA_BYTES } from '@/features/planeacion/schemas/planeacion.schema';
import { createPlaneacionService } from '@/features/planeacion/services/planeacion.service';
import {
  isDomainError,
  toSafeUserMessage,
  type DomainErrorCode,
} from '@/shared/errors/DomainError';
import { createClient } from '@/shared/supabase/server';

function mapearStatusHttp(code: DomainErrorCode): number {
  switch (code) {
    case 'VALIDATION_ERROR':
      return 400;
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'CONFLICT':
      return 409;
    default:
      return 500;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Tu sesión expiró. Inicia sesión nuevamente.',
      },
      { status: 401 },
    );
  }

  try {
    const formData = await request.formData();
    const planeacionIdRaw = formData.get('planeacionId');
    const archivoRaw = formData.get('archivo');

    if (
      typeof planeacionIdRaw !== 'string' ||
      planeacionIdRaw.trim().length === 0 ||
      !(archivoRaw instanceof File)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Debes indicar la planeación y seleccionar un archivo válido.',
        },
        { status: 400 },
      );
    }

    if (archivoRaw.size <= 0) {
      return NextResponse.json(
        {
          ok: false,
          error: 'El archivo está vacío o tiene un tamaño inválido.',
        },
        { status: 400 },
      );
    }

    if (archivoRaw.size > MAX_TAMANO_GUIA_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: 'El archivo supera el tamaño máximo permitido de 4 MB.',
        },
        { status: 400 },
      );
    }

    const planeacionId = planeacionIdRaw.trim();
    const bytes = new Uint8Array(await archivoRaw.arrayBuffer());

    const { recurso } = await createPlaneacionService(
      supabase,
    ).subirGuiaPlaneacion({
      planeacionId,
      archivo: {
        nombre: archivoRaw.name,
        mimeType: archivoRaw.type,
        tamanoBytes: archivoRaw.size,
        bytes,
      },
    });

    revalidatePath('/planeacion');
    revalidatePath('/auditoria');

    return NextResponse.json(
      {
        ok: true,
        data: {
          planeacionId,
          recurso,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const status = isDomainError(error) ? mapearStatusHttp(error.code) : 500;
    const mensaje = toSafeUserMessage(
      error,
      'No fue posible subir la guía adjunta. Intenta de nuevo.',
    );

    return NextResponse.json(
      {
        ok: false,
        error: mensaje,
      },
      { status },
    );
  }
}
