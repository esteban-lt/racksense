import { useQuery } from '@tanstack/react-query';
import { getCurrentUserAction } from '../actions/get-current-user-action';

export const useCurrentUser = () => {
  return useQuery({
    queryKey: ['current-user'],
    queryFn: getCurrentUserAction,
    staleTime: Infinity,
  });
}
