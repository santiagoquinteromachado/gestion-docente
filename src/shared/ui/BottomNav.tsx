'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AulaIcon, type AulaIconName } from './AulaIcons';

type MobileNavItem = {
  href: string;
  label: string;
  icon: AulaIconName;
  isActive: (pathname: string) => boolean;
};

const MOBILE_DESTINATIONS: MobileNavItem[] = [
  {
    href: '/',
    label: 'Inicio',
    icon: 'home',
    isActive: (pathname) =>
      pathname === '/' ||
      pathname.startsWith('/clase') ||
      pathname.startsWith('/pendientes'),
  },
  {
    href: '/planeacion',
    label: 'Planeación',
    icon: 'calendar',
    isActive: (pathname) => pathname.startsWith('/planeacion'),
  },
  {
    href: '/gestion',
    label: 'Gestión',
    icon: 'layers',
    isActive: (pathname) => pathname.startsWith('/gestion'),
  },
  {
    href: '/cuenta',
    label: 'Cuenta',
    icon: 'person',
    isActive: (pathname) =>
      pathname.startsWith('/cuenta') || pathname.startsWith('/auditoria'),
  },
];

export function BottomNav() {
  const pathname = usePathname() ?? '/';

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-low border-t border-light-outline-variant"
    >
      <div className="max-w-[480px] mx-auto grid grid-cols-4">
        {MOBILE_DESTINATIONS.map((item) => {
          const active = item.isActive(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`min-h-14 flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-state-change ${
                active
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <AulaIcon
                name={item.icon}
                filled={active}
                className="w-6 h-6 shrink-0"
              />
              <span className="font-label text-label-sm">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
