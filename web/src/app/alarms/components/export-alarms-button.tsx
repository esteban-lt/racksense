import { useState } from 'react';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { exportAlarmsAction } from '../actions/export-alarms-action';
import type { AlarmFilters } from '../interfaces/alarm-filters';

export const ExportAlarmsButton = ({ filters }: { filters: AlarmFilters }) => {
  const [isExporting, setIsExporting] = useState(false);

  const exportAlarms = async () => {
    setIsExporting(true);
    try {
      const count = await exportAlarmsAction(filters);
      toast.success(`${count} ${count === 1 ? 'alarma exportada' : 'alarmas exportadas'}.`);
    } catch {
      toast.error('No se pudieron exportar las alarmas.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button variant="outline" disabled={isExporting} onClick={exportAlarms}>
      <DownloadIcon data-icon="inline-start" />
      {isExporting ? 'Exportando...' : 'Exportar a Excel'}
    </Button>
  );
}
