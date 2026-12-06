import type { ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';

export const RacksHeader = ({ children }: { children?: ReactNode }) => {
  return (
    <PageHeader title="Racks" description="Racks registrados, su ubicación y el nodo que los monitorea.">
      {children}
    </PageHeader>
  );
}
