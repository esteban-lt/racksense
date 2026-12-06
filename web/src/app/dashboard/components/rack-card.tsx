import { Link } from 'react-router';
import { RelativeTime } from '@/components/relative-time';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useNow } from '@/hooks/use-now';
import type { RackSummary } from '@/interfaces/rack-summary';
import { badgeVariants, statusLabels } from '@/lib/rack-status';
import { SERVICE_REQUEST_SECONDS, secondsLeft, serviceStateBadgeVariants, serviceStateLabels } from '@/lib/service-state';
import { cn, formatDate } from '@/lib/utils';
import { TiltGauge } from './tilt-gauge';
import { TiltSparkline } from './tilt-sparkline';

interface Props {
  summary: RackSummary;
}

const PendingRequest = ({ summary }: Props) => {
  const now = useNow();
  const request = summary.service?.request;
  if (request?.status !== 'waiting') return null;

  const secondsRemaining = secondsLeft(request.updatedAt, SERVICE_REQUEST_SECONDS, now);
  if (!secondsRemaining) return null;

  return <Badge variant="outline">Esperando credencial para {serviceStateLabels[request.to]} · {secondsRemaining} s</Badge>;
}

const nodeStatusLine = ({ rack, latest }: RackSummary) => {
  if (!rack.nodeName) return 'Sin nodo asignado';
  if (!latest) return `${rack.nodeName} sin enviar datos`;
  return `Vibración: ${latest.vibrationRms.toFixed(2)} g | ${rack.nodeName}`;
}

export const RackCard = ({ summary }: Props) => {
  const { rack, status, latest, lastImpact, thresholds, service } = summary;
  const isAlarm = status === 'alarm';

  return (
    <Card className={cn(isAlarm && 'bg-destructive/5 ring-destructive/60')}>
      <CardHeader>
        <CardTitle>
          <Link to={`/racks/${rack.id}`} className="hover:underline">{rack.name}</Link>
        </CardTitle>
        <CardDescription>{rack.location}</CardDescription>
        <CardAction className="flex flex-col items-end gap-1">
          <Badge variant={badgeVariants[status]}>{statusLabels[status]}</Badge>
          {service && service.state !== 'operational' && (
            <Badge variant={serviceStateBadgeVariants[service.state]}>{serviceStateLabels[service.state]}</Badge>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-2">
        <PendingRequest summary={summary} />
        <p className={cn('text-lg font-bold', isAlarm && 'text-destructive')}>
          {latest ? `${latest.tilt.toFixed(1)}° inclinación` : '— sin lectura actual'}
        </p>
        {latest && thresholds && thresholds.tiltAlarmDeg > 0 && (
          <TiltGauge tilt={latest.tilt} status={status} thresholds={thresholds} />
        )}
        {rack.nodeId && <TiltSparkline nodeId={rack.nodeId} />}
        <div className="text-xs text-muted-foreground">
          {latest?.temperature !== undefined && <p>{latest.temperature.toFixed(1)} °C · {latest.humidity?.toFixed(0) ?? '—'} % humedad</p>}
          <p>
            Último impacto: {lastImpact ? `${formatDate(lastImpact.timestamp)} | ${lastImpact.impactG} g` : 'sin registros recientes'}
          </p>
          <p>{nodeStatusLine(summary)}</p>
          {latest && <p>Actualizado <RelativeTime timestamp={latest.timestamp} /></p>}
        </div>
      </CardContent>
    </Card>
  );
}
