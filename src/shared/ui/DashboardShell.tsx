'use client';

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';

const SidebarCollapsedContext = createContext<boolean>(false);

export function useSidebarCollapsed(): boolean {
  return useContext(SidebarCollapsedContext);
}

type DashboardShellProps = {
  docenteEmail: string;
  children: ReactNode;
};

export function DashboardShell({
  docenteEmail,
  children,
}: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <SidebarCollapsedContext.Provider value={sidebarCollapsed}>
      <div className="min-h-screen flex bg-light-surface text-light-on-surface">
        <Sidebar
          docenteEmail={docenteEmail}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />

        <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
          {children}
        </div>

        <BottomNav />
      </div>
    </SidebarCollapsedContext.Provider>
  );
}
