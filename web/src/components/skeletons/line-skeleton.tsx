import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface Props {
  className: string;
  barClassName: string;
}

// A skeleton bar centered in a box as tall as the line of text it stands in for
export const LineSkeleton = ({ className, barClassName }: Props) => {
  return (
    <div className={cn('flex items-center', className)}>
      <Skeleton className={barClassName} />
    </div>
  );
}
