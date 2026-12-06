import { useQuery } from '@tanstack/react-query';
import { getOperatorsAction } from '../actions/get-operators-action';

export const operatorsQueryKey = ['operators'];

export const useOperators = () => {
  return useQuery({
    queryKey: operatorsQueryKey,
    queryFn: getOperatorsAction,
    staleTime: 1000 * 60 * 5,
  });
}
