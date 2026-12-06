import { Link } from 'react-router';
import { ChevronRightIcon } from 'lucide-react';
import { useUnacknowledgedCount } from '@/app/alarms/hooks/use-unacknowledged-count';
import { useOperators } from '@/app/operators/hooks/use-operators';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import type { RackSummary } from '@/interfaces/rack-summary';
import { buildAttentionItems } from '../utils';

export const AttentionCard = ({ summaries }: { summaries: RackSummary[] }) => {
  const unacknowledged = useUnacknowledgedCount();
  const { data: operators } = useOperators();
  const items = buildAttentionItems({ summaries, unacknowledged, operators });

  return (
    <Card className="xl:col-span-2">
      <CardHeader>
        <CardTitle>Requiere atención</CardTitle>
        <CardDescription>Racks, alarmas y operadores que necesitan una acción.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length ? (
          <ItemGroup>
            {items.map((item) => (
              <Item key={item.id} variant="outline" size="sm" render={<Link to={item.href} />}>
                <ItemContent>
                  <ItemTitle>{item.title}</ItemTitle>
                  <ItemDescription>{item.description}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant={item.badge.variant}>{item.badge.label}</Badge>
                  <ChevronRightIcon />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Todo en orden</EmptyTitle>
              <EmptyDescription>No hay racks, alarmas ni operadores pendientes.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
    </Card>
  );
}
