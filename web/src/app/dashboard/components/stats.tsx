import { useUnacknowledgedCount } from '@/app/alarms/hooks/use-unacknowledged-count';
import { useDevices } from '@/app/devices/hooks/use-devices';
import type { RackSummary } from '@/interfaces/rack-summary';
import { useImpactCount } from '../hooks/use-impact-count';
import { SummaryCard } from './summary-card';

export const Stats = ({ summaries }: { summaries: RackSummary[] }) => {
  const unacknowledged = useUnacknowledgedCount();
  const { data: nodes = [] } = useDevices();
  const { data: impacts } = useImpactCount(summaries.flatMap(({ rack }) => rack.nodeId ?? []));
  const online = nodes.filter(({ node }) => node.isActive).length;
  const outOfService = summaries.filter(({ service }) => service && service.state !== 'operational').length;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <SummaryCard title="Alarmas sin reconocer" count={unacknowledged ?? '—'} />
      <SummaryCard title="Impactos (24 h)" count={impacts ?? '—'} />
      <SummaryCard title="Nodos en línea" count={`${online} de ${nodes.length}`} />
      <SummaryCard title="Fuera de operación" count={outOfService} />
    </div>
  );
}
