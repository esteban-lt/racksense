import { useQuery } from '@tanstack/react-query';
import { getDashboardAction } from '../actions/get-dashboard-action';
import { liveRefetchInterval } from '@/lib/live-refetch-interval';

export const useDashboard = () => {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboardAction,
    staleTime: 1000 * 30,
    refetchInterval: liveRefetchInterval,
  });
}
