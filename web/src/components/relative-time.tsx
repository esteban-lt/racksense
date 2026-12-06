import { formatDistanceStrict } from 'date-fns';
import { es } from 'date-fns/locale';
import { useNow } from '@/hooks/use-now';
import { formatDate } from '@/lib/utils';

const REFRESH_MS = 5000;

export const RelativeTime = ({ timestamp }: { timestamp: number }) => {
  const now = useNow(REFRESH_MS);

  return (
    <time dateTime={new Date(timestamp).toISOString()} title={formatDate(timestamp)}>
      {formatDistanceStrict(timestamp, Math.max(now, timestamp), { locale: es, addSuffix: true })}
    </time>
  );
}
