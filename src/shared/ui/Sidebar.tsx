'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AulaIcon, type AulaIconName } from './AulaIcons';
import { DocenteAvatar } from './DocenteAvatar';

type NavDestination = {
  href: string;
  label: string;
  icon: AulaIconName;
  isActive: (pathname: string) => boolean;
};

const NAV_DESTINATIONS: NavDestination[] = [
  {
    href: '/',
    label: 'Inicio',
    icon: 'home',
    isActive: (pathname) => pathname === '/' || pathname.startsWith('/clase'),
  },
  {
    href: '/pendientes',
    label: 'Pendientes',
    icon: 'inbox',
    isActive: (pathname) => pathname.startsWith('/pendientes'),
  },
  {
    href: '/planeacion',
    label: 'Planeación',
    icon: 'calendar',
    isActive: (pathname) => pathname.startsWith('/planeacion'),
  },
  {
    href: '/auditoria',
    label: 'Auditoría',
    icon: 'clipboard_list',
    isActive: (pathname) => pathname.startsWith('/auditoria'),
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
    isActive: (pathname) => pathname.startsWith('/cuenta'),
  },
];

type SidebarProps = {
  docenteEmail: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
};

export function Sidebar({
  docenteEmail,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname() ?? '/';

  return (
    <aside
      aria-label="Barra lateral de escritorio"
      className={`hidden md:flex shrink-0 sticky top-0 h-screen bg-light-surface-container-low border-r border-light-outline-variant p-gutter-lg flex-col justify-between transition-[width] duration-state-change ease-state-change ${
        collapsed ? 'w-20' : 'w-60'
      }`}
    >
      <div className="flex flex-col gap-gutter-xl">
        <div
          className={`flex items-center gap-gutter-sm ${
            collapsed ? 'justify-center px-0' : 'justify-between px-gutter-sm'
          }`}
        >
          <Link
            href="/"
            className="flex items-center gap-gutter-sm text-left min-w-0 rounded-md py-gutter-xs"
          >
            <span className="w-8 h-8 rounded-md bg-brand-blue text-light-on-primary flex items-center justify-center shrink-0">
              <AulaIcon name="school" className="w-5 h-5" />
            </span>
            {!collapsed && (
              <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">
                Aula Clara
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Colapsar barra lateral"
              title="Colapsar barra lateral"
              className="w-9 h-9 rounded-md hover:bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0 transition-colors duration-state-change"
            >
              <AulaIcon name="panel_close" className="w-5 h-5" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expandir barra lateral"
            title="Expandir barra lateral"
            className="mx-auto w-11 h-11 rounded-md hover:bg-light-surface-container text-light-on-surface-variant flex items-center justify-center transition-colors duration-state-change"
          >
            <AulaIcon name="panel_open" className="w-5 h-5" />
          </button>
        )}

        <nav aria-label="Navegación principal" className="flex flex-col gap-gutter-xs">
          {NAV_DESTINATIONS.map((item) => {
            const active = item.isActive(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`min-h-12 flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-md transition-colors duration-state-change ${
                  collapsed ? 'justify-center px-gutter-sm' : ''
                } ${
                  active
                    ? 'bg-light-primary-container text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                }`}
              >
                <AulaIcon
                  name={item.icon}
                  filled={active}
                  className="w-[22px] h-[22px] shrink-0"
                />
                {!collapsed && (
                  <span className="font-label text-label-lg whitespace-nowrap truncate flex-1">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <Link
        href="/cuenta"
        title={collapsed ? docenteEmail || 'Cuenta docente' : undefined}
        className={`pt-gutter-md border-t border-light-outline-variant flex items-center gap-gutter-sm text-left hover:opacity-85 transition-opacity duration-state-change ${
          collapsed ? 'justify-center px-0' : 'px-gutter-xs'
        }`}
      >
        <DocenteAvatar email={docenteEmail} className="w-9 h-9 text-label-sm" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-label text-label-lg text-light-on-surface truncate">
              Docente
            </p>
            <p className="font-label text-label-sm text-light-on-surface-variant truncate">
              {docenteEmail || 'Cuenta activa'}
            </p>
          </div>
        )}
      </Link>
    </aside>
  );
}
