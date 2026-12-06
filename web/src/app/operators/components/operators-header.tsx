import type { ReactNode } from 'react';
import { PageHeader } from '@/components/page-header';

export const OperatorsHeader = ({ children }: { children?: ReactNode }) => {
  return (
    <PageHeader title="Operadores" description="Credenciales RFID que confirman los cambios de estado en los nodos.">
      {children}
    </PageHeader>
  );
}
