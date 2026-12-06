import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/shared/supabase/server';
import { DashboardShell } from '@/shared/ui/DashboardShell';
import { OfflineQueueBridge } from './OfflineQueueBridge';

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <>
      <OfflineQueueBridge />
      <DashboardShell docenteEmail={user.email ?? ''}>
        {children}
      </DashboardShell>
    </>
  );
}
