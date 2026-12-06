import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Operator } from '@/interfaces/operator';
import { saveOperatorsAction } from '../actions/save-operators-action';
import { operatorsQueryKey, useOperators } from './use-operators';

export const useSaveOperators = () => {
  const queryClient = useQueryClient();
  const { data } = useOperators();
  const nodeIds = data?.nodes.map(({ id }) => id) ?? [];

  const mutation = useMutation({
    mutationFn: (operators: Operator[]) => saveOperatorsAction(operators, nodeIds),
    onSettled: () => queryClient.invalidateQueries({ queryKey: operatorsQueryKey }),
  });

  return mutation;
}
