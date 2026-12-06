import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  title: string;
  isEmpty: boolean;
  isLoading?: boolean;
  emptyText?: string;
  children: ReactNode;
}

const ChartCardBody = ({ isEmpty, isLoading, emptyText, children }: Omit<Props, 'title'>) => {
  if (isLoading) return <Skeleton className="h-72" />;
  if (isEmpty) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return children;
}

export const ChartCard = ({ title, emptyText = 'Sin datos en este periodo.', ...props }: Props) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartCardBody emptyText={emptyText} {...props} />
      </CardContent>
    </Card>
  );
}
