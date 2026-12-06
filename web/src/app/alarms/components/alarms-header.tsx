import type { ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';

export const AlarmsHeader = ({ children }: { children?: ReactNode }) => {
  return (
    <PageHeader title="Alarmas" description="Historial de alarmas generadas por los racks.">
      {children}
    </PageHeader>
  );
}
