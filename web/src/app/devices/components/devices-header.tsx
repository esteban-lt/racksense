import type { ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';

export const DevicesHeader = ({ children }: { children?: ReactNode }) => {
  return (
    <PageHeader title="Dispositivos" description="Nodos ESP32 registrados en ThingsBoard y su conexión.">
      {children}
    </PageHeader>
  );
}
