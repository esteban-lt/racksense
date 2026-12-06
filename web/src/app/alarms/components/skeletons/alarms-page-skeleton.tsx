import { DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlarmsHeader } from '../alarms-header';
import { AlarmsSkeleton } from './alarms-skeleton';

export const AlarmsPageSkeleton = () => {
  return (
    <>
      <AlarmsHeader>
        <Button variant="outline" disabled>
          <DownloadIcon data-icon="inline-start" />
          Exportar a Excel
        </Button>
      </AlarmsHeader>
      <AlarmsSkeleton />
    </>
  );
}
