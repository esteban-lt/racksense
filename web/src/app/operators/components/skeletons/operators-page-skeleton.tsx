import { Button } from '@/components/ui/button';
import { OperatorsHeader } from '../operators-header';
import { OperatorsSkeleton } from './operators-skeleton';

export const OperatorsPageSkeleton = () => {
  return (
    <>
      <OperatorsHeader>
        <Button disabled>Agregar operador</Button>
      </OperatorsHeader>
      <OperatorsSkeleton />
    </>
  );
}
