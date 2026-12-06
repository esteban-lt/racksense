import { Link } from 'react-router';
import { ArrowRightIcon } from 'lucide-react';
import { useOperators } from '@/app/operators/hooks/use-operators';
import { useRecentRfidActivity } from '@/app/racks/hooks/use-rfid-activity';
import { RelativeTime } from '@/components/relative-time';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import { Skeleton } from '@/components/ui/skeleton';
import type { RackSummary } from '@/interfaces/rack-summary';
import type { RfidActivity } from '@/interfaces/rfid-activity';
import { serviceStateLabels } from '@/lib/service-state';

const ACTIVITY_LIMIT = 5;

const ActivityDetail = ({ row }: { row: RfidActivity }) => {
  if (row.change) {
    return (
      <>
        {serviceStateLabels[row.change.from]} <ArrowRightIcon className="inline size-3" /> {serviceStateLabels[row.change.to]}
      </>
    );
  }
  return row.granted ? 'Credencial leída' : 'Acceso denegado';
}

export const RecentActivityCard = ({ summaries }: { summaries: RackSummary[] }) => {
  const racks = summaries.flatMap(({ rack }) => (rack.nodeId ? [rack] : []));
  const { activity, isLoading } = useRecentRfidActivity(racks.map(({ nodeId }) => nodeId!), ACTIVITY_LIMIT);
  const { data: operators } = useOperators();
  const operatorName = (uid: string) => operators?.operators.find((operator) => operator.uid === uid)?.name || uid;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actividad reciente</CardTitle>
        <CardDescription>Credenciales y cambios de estado en todos los racks.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className="h-40" />}
        {!isLoading && !activity.length && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Sin actividad</EmptyTitle>
              <EmptyDescription>Aún no se han leído credenciales.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <ItemGroup>
          {activity.map((row) => {
            const rack = racks.find(({ nodeId }) => nodeId === row.nodeId);
            return (
              <Item key={`${row.nodeId}-${row.timestamp}`} size="xs" render={<Link to={`/racks/${rack?.id}`} />}>
                <ItemContent>
                  <ItemTitle>{operatorName(row.uid)}</ItemTitle>
                  <ItemDescription>
                    Rack {rack?.name} · <ActivityDetail row={row} />
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={row.granted ? 'normal' : 'danger'}>{row.granted ? 'Permitido' : 'Denegado'}</Badge>
                  <ItemDescription><RelativeTime timestamp={row.timestamp} /></ItemDescription>
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
