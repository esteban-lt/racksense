import { Button } from '@/components/ui/button';
import { RacksHeader } from '../racks-header';
import { RacksSkeleton } from './racks-skeleton';

export const RacksPageSkeleton = () => {
  return (
    <>
      <RacksHeader>
        <Button disabled>Nuevo rack</Button>
      </RacksHeader>
      <RacksSkeleton />
    </>
  );
}
