import { useState } from 'react';
import { ArrowLeftIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { badgeVariants, statusLabels } from '@/lib/rack-status';
import type { HistoryRange } from '../interfaces/rack-history';
import { RackLoadError } from '../components/rack-load-error';
import { useLiveRacks } from '../hooks/use-live-racks';
import { useRack } from '../hooks/use-rack';
import { useRackHistory } from '../hooks/use-rack-history';
import { useThresholds } from '../hooks/use-thresholds';
import { AlarmsCard } from './components/alarms-card';
import { CurrentStateCard } from './components/current-state-card';
import { ImpactsChart } from './components/impacts-chart';
import { NodeControlCard } from './components/node-control-card';
import { Rack3DCard } from './components/rack-3d-card';
import { RackDetailSkeleton } from './components/skeletons/rack-detail-skeleton';
import { RfidActivityCard } from './components/rfid-activity-card';
import { ServiceStateCard } from './components/service-state-card';
import { ThresholdsCard } from './components/thresholds-card';
import { TiltChart } from './components/tilt-chart';
import { VibrationChart } from './components/vibration-chart';

const ranges: HistoryRange[] = ['1h', '6h', '24h', '7d'];

const Index = () => {
  const { id = '' } = useParams();
  const [range, setRange] = useState<HistoryRange>('1h');
  const { data: summary, isLoading, isError } = useRack(id);
  useLiveRacks(['rack', id], summary?.rack.nodeId ? [summary.rack.nodeId] : []);
  const { data: history, isLoading: isHistoryLoading } = useRackHistory(summary?.rack.nodeId, range);
  const { data: thresholds } = useThresholds(summary?.rack.nodeId);

  if (isLoading) return <RackDetailSkeleton />;
  if (isError || !summary) return <RackLoadError title="No se pudo cargar el rack" />;

  const { rack, status, latest } = summary;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" nativeButton={false} render={<Link to="/racks" />}>
            <ArrowLeftIcon />
          </Button>
          <h1 className="text-xl font-semibold">Rack {rack.name} · {rack.location}</h1>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={badgeVariants[status]}>{statusLabels[status]}</Badge>
          <span>{rack.nodeName ?? 'Sin nodo asignado'}{latest && ` · señal ${latest.rssi} dBm`}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Rack3DCard summary={summary} alarmDeg={thresholds?.tiltAlarmDeg} />
        <CurrentStateCard summary={summary} />
      </div>

      {rack.nodeId && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <ServiceStateCard nodeId={rack.nodeId} status={status} />
            <NodeControlCard nodeId={rack.nodeId} status={status} className="flex-1" />
          </div>
          {thresholds && <ThresholdsCard nodeId={rack.nodeId} thresholds={thresholds} />}
        </div>
      )}

      <ToggleGroup variant="outline" value={[range]} onValueChange={([value]) => value && setRange(value as HistoryRange)}>
        {ranges.map((item) => (
          <ToggleGroupItem key={item} value={item}>{item}</ToggleGroupItem>
        ))}
      </ToggleGroup>

      <TiltChart data={history?.telemetry ?? []} range={range} thresholds={thresholds} isLoading={isHistoryLoading} />

      <div className="grid gap-4 lg:grid-cols-2">
        <VibrationChart data={history?.telemetry ?? []} range={range} isLoading={isHistoryLoading} />
        <ImpactsChart data={history?.impacts ?? []} range={range} thresholds={thresholds} isLoading={isHistoryLoading} />
      </div>

      {rack.nodeId && <AlarmsCard nodeId={rack.nodeId} />}

      {rack.nodeId && <RfidActivityCard nodeId={rack.nodeId} rackName={rack.name} />}
    </>
  );
}

export default Index;
