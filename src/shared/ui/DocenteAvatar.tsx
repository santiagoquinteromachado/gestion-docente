type DocenteAvatarProps = {
  email?: string | null;
  nombre?: string | null;
  className?: string;
};

function obtenerInicialesDocente(
  nombre?: string | null,
  email?: string | null,
): string {
  const nombreLimpio = nombre?.trim();
  if (nombreLimpio && nombreLimpio.length > 0) {
    const partes = nombreLimpio.split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return nombreLimpio.slice(0, 2).toUpperCase();
  }

  const emailLimpio = email?.trim();
  if (emailLimpio && emailLimpio.length > 0) {
    const localPart = emailLimpio.split('@')[0] ?? emailLimpio;
    const segmentos = localPart.split(/[._-]+/).filter(Boolean);
    if (segmentos.length >= 2) {
      return `${segmentos[0][0]}${segmentos[1][0]}`.toUpperCase();
    }
    const soloLetras = localPart.replace(/[^a-zA-Z0-9]/g, '');
    if (soloLetras.length >= 2) {
      return soloLetras.slice(0, 2).toUpperCase();
    }
    if (soloLetras.length === 1) {
      return soloLetras.toUpperCase();
    }
  }

  return 'PR';
}

export function DocenteAvatar({
  email,
  nombre,
  className = 'w-10 h-10 text-label-lg',
}: DocenteAvatarProps) {
  const iniciales = obtenerInicialesDocente(nombre, email);

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full bg-light-primary-container text-light-on-primary-container border border-light-outline-variant font-headline font-bold select-none shrink-0 ${className}`}
    >
      {iniciales}
    </span>
  );
}
