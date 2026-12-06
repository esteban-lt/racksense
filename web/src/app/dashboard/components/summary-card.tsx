import type { ReactNode } from 'react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Props {
  title: string;
  count: ReactNode;
  color?: string;
  active?: boolean;
  onClick?: () => void;
}

export const SummaryCard = ({ title, count, color, active = false, onClick }: Props) => {
  const interactive = onClick !== undefined;

  return (
    <Card
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive ? active : undefined}
      className={cn(interactive && 'cursor-pointer hover:bg-muted/50', active && 'ring-2 ring-primary')}
      onClick={onClick}
      onKeyDown={interactive ? (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onClick();
      } : undefined}
    >
      <CardHeader className="flex items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          {color && <span className={cn('size-2.5 rounded-full', color)} />}
          {title}
        </CardTitle>
        <span className="text-lg font-bold">{count}</span>
      </CardHeader>
    </Card>
  );
};
